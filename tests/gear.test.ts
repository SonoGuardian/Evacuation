import { describe, expect, it } from 'vitest';
import { createBase } from '../src/sim/base/base';
import { autoFill, planEquip, squadOptions } from '../src/sim/base/provision';
import type { BaseState } from '../src/sim/base/types';
import { applyMoves, baseCells, clearSoldierMoves, packTabs, soldierPackCells, squadPackCells, totals } from '../src/ui/gear/gearPacks';
import { dollView, slotsFor, soldierEncumbrance, statStrip } from '../src/ui/gear/gearVM';
import { columnTops } from '../src/ui/gear/paperDoll';
import { loggedRunModel } from '../src/ui/gear/runGear';
import { planModel } from '../src/ui/inventory/planModel';
import { IDLE, pick } from '../src/ui/inventory/transfer';
import { startExpedition } from '../src/sim/base/provision';

function setup() {
  const b = createBase('gear');
  const base: BaseState = { ...b, stock: { ...b.stock, 'ammo.rifle': 20, 'ammo.dmr': 10, 'ammo.pdw': 10, medkit: 4 }, armory: ['vest-light', 'vest-heavy', 'boots-quiet', 'suppressor', 'field-bandage'] };
  const soldiers = squadOptions(base, 'r').map((s) => ({ ...s, rank: 3, equipment: { ...s.equipment, utility: [null, null] } }));
  const plan = autoFill(base, soldiers);
  return { base, plan, model: planModel(base, plan) };
}

describe('gear screen view-models (15e)', () => {
  it('doll: head dimmed, weapon filled, others empty and enabled', () => {
    const { model } = setup();
    const v = dollView(model, 0, IDLE);
    expect(v.find((d) => d.id === 'head')).toMatchObject({ enabled: false, cell: { state: 'locked' } });
    expect(v.find((d) => d.id === 'weapon')!.cell.state).toBe('filled');
    expect(v.filter((d) => d.enabled && d.id !== 'weapon').every((d) => d.cell.state === 'empty')).toBe(true);
  });

  it('picking a vest from base lights Body only; boots light Feet only', () => {
    const { model } = setup();
    const vest = dollView(model, 0, pick({ kind: 'base' }, { kind: 'item', id: 'vest-light' }, 1));
    expect(vest.filter((d) => d.cell.state === 'target').map((d) => d.id)).toEqual(['body']);
    expect(vest.find((d) => d.id === 'feet')!.cell).toMatchObject({ state: 'invalid', reason: 'Slot needs boots' });
    const boots = dollView(model, 0, pick({ kind: 'base' }, { kind: 'item', id: 'boots-quiet' }, 1));
    expect(boots.filter((d) => d.cell.state === 'target').map((d) => d.id)).toEqual(['feet']);
    expect(slotsFor(model.soldiers()[0], 'suppressor')).toEqual(['weaponModA', 'weaponModB']);
  });

  it('stat strip: a heavy vest adds armor, costs speed, shows signed deltas', () => {
    const { base, plan } = setup();
    const after = planEquip(base, plan, 0, 'armor', 0, 'vest-heavy')!;
    const strip = statStrip(after.soldiers[0], plan.soldiers[0]);
    const by = Object.fromEntries(strip.map((s) => [s.key, s]));
    expect(by.armor.sign).toBe('better');
    expect(by.armor.delta).toMatch(/^\+\d+%$/);
    expect(by.speed.sign).toBe('worse');
    expect(by.speed.delta?.startsWith('−')).toBe(true);
    expect(by.capacity).toMatchObject({ sign: 'same', delta: null });
    expect(statStrip(plan.soldiers[0], plan.soldiers[0]).every((s) => s.delta === null)).toBe(true);
  });

  it('encumbrance follows moves', () => {
    const { model } = setup();
    const before = soldierEncumbrance(model, 0);
    const m = model.apply({ entry: { kind: 'item', id: 'vest-heavy' }, from: { kind: 'base' }, to: { kind: 'slot', index: 0, slot: 'body' }, amount: 1 });
    const after = soldierEncumbrance(m, 0);
    expect(after.kg).toBeGreaterThan(before.kg);
    expect(Number.isFinite(after.kg) && Number.isFinite(after.cap)).toBe(true);
  });

  it('moves and Clear soldier keep totals; packs list what each place holds', () => {
    const { model } = setup();
    const t0 = totals(model);
    let m = model.apply({ entry: { kind: 'item', id: 'vest-light' }, from: { kind: 'base' }, to: { kind: 'slot', index: 1, slot: 'body' }, amount: 1 });
    m = m.apply({ entry: { kind: 'res', id: 'medkit' }, from: { kind: 'base' }, to: { kind: 'squad' }, amount: 2 });
    expect(totals(m)).toEqual(t0);
    const cleared = applyMoves(m, clearSoldierMoves(m, 1));
    expect(totals(cleared)).toEqual(t0);
    expect(cleared.spare(1)).toBe(0);
    expect(dollView(cleared, 1, IDLE).filter((d) => d.cell.entry && d.id !== 'weapon')).toEqual([]);
    expect(soldierPackCells(m, 0).filter((c) => c.entry).length).toBe(m.spare(0));
    expect(squadPackCells(m).length).toBeGreaterThanOrEqual(24);
    expect(baseCells(m).some((c) => c.entry?.id === 'vest-light')).toBe(false);
    expect(packTabs(m)).toEqual(['soldier', 'squad', 'base']);
  });

  it('run mode: no base tab; accepted moves are logged as reducer actions and undo drops them', () => {
    const { base, plan } = setup();
    const run = startExpedition(base, plan, 'r')!.run;
    const m = loggedRunModel(run);
    expect(packTabs(m)).toEqual(['soldier', 'squad']);
    const i = run.roster.findIndex((s) => s.ammo.spare > 0);
    const moved = m.apply({ entry: { kind: 'res', id: run.roster[i].role === 'marksman' ? 'ammo.dmr' : run.roster[i].role === 'medic' ? 'ammo.pdw' : 'ammo.rifle' }, from: { kind: 'soldier', index: i }, to: { kind: 'squad' }, amount: 1 }) as ReturnType<typeof loggedRunModel>;
    expect(moved.log()).toEqual([{ type: 'ShiftMags', soldierId: run.roster[i].id, delta: -1 }]);
    expect(m.log()).toEqual([]);
  });

  it('doll columns never overlap', () => {
    const tops = columnTops([14, 15, 16, 150]);
    for (let i = 1; i < tops.length; i++) expect(tops[i] - tops[i - 1]).toBeGreaterThanOrEqual(62);
  });
});
