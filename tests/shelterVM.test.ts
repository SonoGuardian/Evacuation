import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { applyBaseAction } from '../src/sim/base/actions';
import { createBase } from '../src/sim/base/base';
import { autoFill, squadOptions } from '../src/sim/base/provision';
import type { BaseState, Settlement } from '../src/sim/base/types';
import { createRun } from '../src/sim/run/reducer';
import { createWorld } from '../src/sim/world';
import { debriefVM } from '../src/ui/viewmodels/debriefVM';
import { loadChip, loadSheet } from '../src/ui/viewmodels/loadVM';
import { provisionSummary } from '../src/ui/viewmodels/provisionVM';
import { buildOptions, moduleDetail, recipeRows, slotCards, stockStrip } from '../src/ui/viewmodels/shelterVM';

const noNaN = (o: unknown) => expect(JSON.stringify(o)).not.toMatch(/NaN|undefined|Infinity/);

describe('shelter view-models (TASK 13g)', () => {
  it('stock strip marks near-cap resources and survives an empty stock', () => {
    const b = createBase('v');
    b.stock.rations = 13; // cap 15
    const strip = stockStrip(b);
    expect(strip.find((s) => s.id === 'rations')?.nearCap).toBe(true);
    expect(strip.find((s) => s.id === 'scrap')?.nearCap).toBe(false);
    const empty: BaseState = { ...b, stock: Object.fromEntries(Object.keys(b.stock).map((k) => [k, 0])) as BaseState['stock'] };
    noNaN(stockStrip(empty));
    noNaN(slotCards(empty));
    noNaN(provisionSummary(empty, autoFill(empty, squadOptions(empty, 'r'))));
  });

  it('module cards: core first, affordable / short / maxed, empty and locked slots', () => {
    let b = withStartStock(createBase('v'));
    const cards = slotCards(b);
    expect(cards.slice(0, 2).map((c) => c.kind === 'module' && c.id)).toEqual(['commandPost', 'storage']);
    expect(cards.filter((c) => c.kind === 'empty')).toHaveLength(3);
    const locked = cards.filter((c) => c.kind === 'locked');
    expect(locked).toHaveLength(4);
    expect(locked[0].kind === 'locked' && locked[0].ep).toBe(1);
    expect(locked[0].kind === 'locked' && locked[0].canExpand).toBe(false);
    expect(locked[1].kind === 'locked' && locked[1].ep).toBe(null);
    const storage = cards[1];
    expect(storage.kind === 'module' && storage.upgrade?.affordable).toBe(true); // scrap 6 of 10
    const cp = cards[0];
    expect(cp.kind === 'module' && cp.upgrade?.affordable).toBe(true);
    b = { ...b, stock: { ...b.stock, scrap: 0 } };
    const poor = slotCards(b)[1];
    expect(poor.kind === 'module' && poor.upgrade?.affordable).toBe(false);
    expect(poor.kind === 'module' && poor.upgrade?.cost[0].text).toMatch(/not enough/);
    let rich: BaseState = { ...createBase('r'), stock: { ...createBase('r').stock, scrap: 20, parts: 12 } };
    rich = applyBaseAction(rich, { type: 'Upgrade', moduleId: 'storage' });
    rich = { ...rich, stock: { ...rich.stock, scrap: 20, parts: 12 } };
    rich = applyBaseAction(rich, { type: 'Upgrade', moduleId: 'storage' });
    const maxed = slotCards(rich)[1];
    expect(maxed.kind === 'module' && maxed.upgrade).toBe(null);
    expect(buildOptions(createBase('v')).map((o) => o.id)).toEqual(['workshop', 'barracks', 'infirmary', 'pantry', 'watchpost']);
    expect(moduleDetail(createBase('v'), 'storage').refund).toBe(null);
  });

  it('recipe rows: locked without a Workshop, capped after the bench limit', () => {
    let b: BaseState = withStartStock(createBase('v'));
    expect(recipeRows(b, (id) => id).every((r) => r.block === 'locked')).toBe(true);
    b = applyBaseAction(b, { type: 'Build', moduleId: 'workshop', slot: 1 });
    b = { ...b, stock: { ...b.stock, 'ammo.rifle': 0 } };
    const rows = recipeRows(b, (id) => id);
    expect(rows.find((r) => r.id === 'mag-rifle')?.block).toBe(null);
    expect(rows.find((r) => r.id === 'scope')?.block).toBe('locked');
    b = applyBaseAction(b, { type: 'Craft', recipeId: 'mag-rifle', count: 1 });
    expect(recipeRows(b, (id) => id).find((r) => r.id === 'mag-pdw')?.block).toBe('capped');
  });

  it('provisioning summary: load text, free kg, rations and warnings', () => {
    const b = createBase('v');
    const s = provisionSummary(b, autoFill(b, squadOptions(b, 'r')));
    expect(s.loadText).toMatch(/^Load \d+(\.\d)? \/ \d+(\.\d)? kg$/);
    expect(s.freeText).toMatch(/Free for loot/);
    expect(s.rationsText).toBe('Rations: 4 of 12 (-4)');
    expect(s.canStart).toBe(true);
    expect(s.soldiers.every((r) => r.levelLabel.length > 0)).toBe(true);
    expect(s.takes.find((x) => x.id === 'rations')?.amount).toBe(4);
    const over = provisionSummary(b, { ...autoFill(b, squadOptions(b, 'r')), pack: { scrap: 40 } });
    expect(over.canStart).toBe(false);
    expect(over.errors.join(' ')).toMatch(/Overloaded/);
  });

  it('load chip and sheet: hidden outside shelter runs, haul rows with weights', () => {
    const run = createRun('l');
    const plain = createWorld(3, FIRST_MISSION, STARTING_SQUAD, {});
    expect(loadChip(plain)).toBeNull();
    const w = createWorld(3, FIRST_MISSION, STARTING_SQUAD, { roster: run.roster, medkits: 2, shelter: true });
    w.stash.scrap = 3;
    const chip = loadChip(w)!;
    expect(chip.text).toMatch(/^\d+ \/ \d+ kg$/);
    const sheet = loadSheet(w, (id) => id)!;
    expect(sheet.haul).toEqual([{ id: 'scrap', name: 'Scrap', count: 3, kg: 6, banked: true }]);
    expect(sheet.soldiers).toHaveLength(4);
    noNaN(sheet);
  });

  it('debrief rows only for resources that moved', () => {
    const s: Settlement = { outcome: 'won', banked: { scrap: 10 }, returned: { medkit: 1 }, returnedItems: ['scope'], lost: {}, lostItems: [], overflow: { scrap: 2 }, rationsSpent: 4, epEarned: 1, produced: { rations: 2 } };
    const vm = debriefVM(s);
    expect(vm.title).toBe('Expedition won');
    expect(vm.rows.map((r) => r.id)).toEqual(['medkit', 'scrap', 'rations']);
    expect(vm.rows.find((r) => r.id === 'scrap')).toMatchObject({ banked: 10, overflow: 2 });
    expect(vm.lines).toContain('Expansion Points +1');
    const empty = debriefVM({ ...s, outcome: 'lost', banked: {}, returned: {}, returnedItems: [], overflow: {}, rationsSpent: 0, epEarned: 0, produced: {} });
    expect(empty.lines).toEqual(['Nothing changed hands.']);
  });
});

/** The 13b starting stock (scrap 10, parts 4): enough for the first builds these tests make. */
function withStartStock(b: BaseState): BaseState {
  return { ...b, stock: { ...b.stock, scrap: 10, parts: 4 } };
}
