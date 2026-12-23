import { describe, expect, it } from 'vitest';
import { RECIPES } from '../src/data/recipes';
import { createBase } from '../src/sim/base/base';
import { applyBaseAction, canAfford, craftAllowance, nextLevelCost, nextSlotCost, recipeCost, startOfRun } from '../src/sim/base/actions';
import { MODULES, type ModuleId } from '../src/data/modules';
import { campHealBonus, firstGroupSmaller, moduleLevel, reinforcementDelayBonus, squadSizeCap, stockCaps } from '../src/sim/base/effects';
import type { BaseState } from '../src/sim/base/types';
import { createPressure } from '../src/sim/pressure';

const rich = (): BaseState => ({ ...createBase('t'), stock: { ...createBase('t').stock, scrap: 60, parts: 40, rations: 40, intel: 10 } });

describe('shelter modules (TASK 13d)', () => {
  it('builds into a free slot and spends the cost; invalid builds change nothing', () => {
    const b = rich();
    const built = applyBaseAction(b, { type: 'Build', moduleId: 'workshop', slot: 1 });
    expect(moduleLevel(built, 'workshop')).toBe(1);
    expect(built.stock.scrap).toBe(b.stock.scrap - 6);
    expect(built.stock.parts).toBe(b.stock.parts - 2);
    expect(applyBaseAction(built, { type: 'Build', moduleId: 'pantry', slot: 1 })).toBe(built); // slot taken
    expect(applyBaseAction(built, { type: 'Build', moduleId: 'pantry', slot: 4 })).toBe(built); // locked slot
    expect(applyBaseAction(built, { type: 'Build', moduleId: 'workshop', slot: 2 })).toBe(built); // already built
    expect(applyBaseAction(built, { type: 'Build', moduleId: 'storage', slot: 2 })).toBe(built); // core
    const poor = createBase('p');
    poor.stock.scrap = 2;
    expect(applyBaseAction(poor, { type: 'Build', moduleId: 'barracks', slot: 1 })).toBe(poor);
  });

  it('upgrades to max level 3 and refunds half of scrap and parts on demolish', () => {
    let b = applyBaseAction(rich(), { type: 'Build', moduleId: 'workshop', slot: 2 });
    b = applyBaseAction(b, { type: 'Upgrade', moduleId: 'workshop' });
    b = applyBaseAction(b, { type: 'Upgrade', moduleId: 'workshop' });
    expect(moduleLevel(b, 'workshop')).toBe(3);
    expect(applyBaseAction(b, { type: 'Upgrade', moduleId: 'workshop' })).toBe(b);
    b = { ...b, stock: { ...b.stock, scrap: 0, parts: 0 } }; // room under the caps for the refund
    const before = b.stock;
    const d = applyBaseAction(b, { type: 'Demolish', moduleId: 'workshop' });
    expect(moduleLevel(d, 'workshop')).toBe(0);
    expect(d.stock.scrap - before.scrap).toBe(Math.floor((6 + 8 + 12) / 2));
    expect(d.stock.parts - before.parts).toBe(Math.floor((2 + 4 + 8) / 2));
    expect(applyBaseAction(d, { type: 'Demolish', moduleId: 'storage' })).toBe(d); // core stays
  });

  it('slots cost EP: 1, 1, 2, 2 up to 7', () => {
    let b: BaseState = { ...createBase('e'), expansionPoints: 10 };
    const costs: number[] = [];
    while (nextSlotCost(b) !== null) {
      costs.push(nextSlotCost(b)!);
      b = applyBaseAction(b, { type: 'ExpandSlots' });
    }
    expect(costs).toEqual([1, 1, 2, 2]);
    expect(b.slots).toBe(7);
    expect(b.expansionPoints).toBe(4);
    expect(applyBaseAction({ ...createBase('z') }, { type: 'ExpandSlots' }).slots).toBe(3);
  });

  it('crafting: tiers, bench cap per run, discount at L3, reset at run start', () => {
    let b = rich();
    expect(applyBaseAction(b, { type: 'Craft', recipeId: 'mag-rifle', count: 1 })).toBe(b); // no workshop
    b = applyBaseAction(b, { type: 'Build', moduleId: 'workshop', slot: 1 });
    b.stock['ammo.rifle'] = 0;
    expect(applyBaseAction(b, { type: 'Craft', recipeId: 'scope', count: 1 })).toBe(b); // tier 2
    const one = applyBaseAction(b, { type: 'Craft', recipeId: 'mag-rifle', count: 1 });
    expect(one.stock['ammo.rifle']).toBe(2);
    expect(craftAllowance(one, 'mag-rifle')).toBe(0); // L1 bench cap 2 mags
    expect(applyBaseAction(one, { type: 'Craft', recipeId: 'mag-pdw', count: 1 })).toBe(one);
    expect(craftAllowance(startOfRun(one), 'mag-pdw')).toBe(1);
    const vest = applyBaseAction(b, { type: 'Craft', recipeId: 'vest-light', count: 2 });
    expect(vest.armory.filter((i) => i === 'vest-light')).toHaveLength(2);
    let l3 = applyBaseAction(b, { type: 'Upgrade', moduleId: 'workshop' });
    l3 = applyBaseAction(l3, { type: 'Upgrade', moduleId: 'workshop' });
    expect(recipeCost(l3, 'vest-heavy')).toEqual({ scrap: 6, parts: 3 });
    for (const r of RECIPES) expect(Object.keys(r.cost).length).toBeGreaterThan(0);
  });

  it('effects come from pure functions per module level', () => {
    let b = rich();
    expect([squadSizeCap(b), reinforcementDelayBonus(b), campHealBonus(b), stockCaps(b).scrap]).toEqual([4, 0, 0, 20]);
    for (const id of ['barracks', 'watchpost', 'infirmary'] as const) b = applyBaseAction(b, { type: 'Build', moduleId: id, slot: b.modules.length - 1 });
    expect(reinforcementDelayBonus(b)).toBe(20);
    expect(campHealBonus(b)).toBeCloseTo(0.1);
    for (const id of ['barracks', 'watchpost', 'storage'] as const) b = applyBaseAction(b, { type: 'Upgrade', moduleId: id });
    expect(squadSizeCap(b)).toBe(5);
    expect(reinforcementDelayBonus(b)).toBe(40);
    expect(stockCaps(b).scrap).toBe(30);
    b = applyBaseAction(b, { type: 'Upgrade', moduleId: 'watchpost' });
    expect(firstGroupSmaller(b)).toBe(1);
    const p = createPressure({ startSeconds: 90, intervalSeconds: 40, groupSize: [2, 3], maxTotal: 10 }, reinforcementDelayBonus(b));
    expect(p?.nextIn).toBe(150);
  });

  it('modules with a build delay are not active until ready', () => {
    const b = applyBaseAction(rich(), { type: 'Build', moduleId: 'pantry', slot: 1 });
    const delayed: BaseState = { ...b, modules: b.modules.map((m) => (m.id === 'pantry' ? { ...m, readyIn: 1 } : m)) };
    expect(moduleLevel(delayed, 'pantry')).toBe(0);
    expect(moduleLevel(startOfRun(delayed), 'pantry')).toBe(1);
  });
});

describe('starting stock', () => {
  it('a new shelter cannot afford any build or upgrade', () => {
    const b = createBase('fresh');
    for (const id of Object.keys(MODULES) as ModuleId[]) {
      const built = b.modules.some((m) => m.id === id);
      const cost = built ? nextLevelCost(b, id) : MODULES[id].cost[0];
      if (cost) expect(canAfford(b.stock, cost), id).toBe(false);
    }
  });
});
