import { describe, expect, it } from 'vitest';
import { DOLL_SLOTS } from '../src/data/equipmentSlots';
import { DISPLAY_GEAR_IDS, ITEM_DISPLAY, RESOURCE_DISPLAY } from '../src/data/itemDisplay';
import { ITEMS, type ItemId } from '../src/data/items';
import { RESOURCE_IDS } from '../src/data/resources';
import { createBase } from '../src/sim/base/base';
import { autoFill, squadOptions, startExpedition } from '../src/sim/base/provision';
import type { BaseState } from '../src/sim/base/types';
import { applyRunAction } from '../src/sim/run/reducer';
import { canPlace, dollCells, dollSlotEnabled } from '../src/ui/inventory/doll';
import { gridLayout, gridMove } from '../src/ui/inventory/gridLayout';
import { planModel } from '../src/ui/inventory/planModel';
import { runModel } from '../src/ui/inventory/runModel';
import { IDLE, cancel, clampAmount, history, pick, place, push, quickTarget, redoH, splitAmounts, undoH, validTargets, allLocations } from '../src/ui/inventory/transfer';
import { ICON_NAMES } from '../src/ui/theme/icons';

function richBase(): BaseState {
  const b = createBase('inv-test');
  return { ...b, stock: { ...b.stock, 'ammo.rifle': 12, 'ammo.dmr': 8, 'ammo.pdw': 8, medkit: 4 }, armory: ['vest-light', 'vest-heavy', 'suppressor', 'scope', 'boots-quiet', 'field-bandage'] };
}

function prep() {
  const base = richBase();
  const plan = autoFill(base, squadOptions(base, 'r'));
  return { base, plan, model: planModel(base, plan) };
}

describe('item display data (15c)', () => {
  it('covers every resource and item with a real icon, tier 1-3 and a positive stack size', () => {
    for (const id of RESOURCE_IDS) {
      expect(ICON_NAMES).toContain(RESOURCE_DISPLAY[id].icon);
      expect(RESOURCE_DISPLAY[id].stackSize).toBeGreaterThan(0);
    }
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      expect(ICON_NAMES).toContain(ITEM_DISPLAY[id].icon);
      expect([1, 2, 3]).toContain(ITEM_DISPLAY[id].tier);
    }
  });

  it('every gear item fits some doll slot; head is reserved (no head items yet)', () => {
    for (const id of DISPLAY_GEAR_IDS) expect(DOLL_SLOTS.some((d) => d.accepts.includes(ITEM_DISPLAY[id].category))).toBe(true);
    expect(dollSlotEnabled('head')).toBe(false);
    expect(dollSlotEnabled('body')).toBe(true);
  });
});

describe('placement rules (15c)', () => {
  it('canPlace: slot category, fixed weapon, role, rank-gated utility slots', () => {
    const { plan } = prep();
    const medic = plan.soldiers.find((s) => s.role === 'medic')!;
    const assault = plan.soldiers.find((s) => s.role === 'assault')!;
    expect(canPlace({ ...assault, rank: 0 }, 'body', 'vest-light').ok).toBe(false);
    expect(canPlace({ ...assault, rank: 3 }, 'body', 'vest-light').ok).toBe(true);
    expect(canPlace(assault, 'feet', 'vest-light')).toMatchObject({ ok: false, reason: 'Slot needs boots' });
    expect(canPlace(assault, 'weapon', 'scope')).toMatchObject({ ok: false });
    expect(canPlace(assault, 'head', 'scope')).toMatchObject({ ok: false, reason: 'No items yet' });
    expect(canPlace(assault, 'utilityA', 'field-bandage').ok).toBe(false);
    expect(canPlace(medic, 'utilityA', 'field-bandage').ok).toBe(true);
  });

  it('Prepare moves: stock, spare cap, ammo class, weight; totals are kept', () => {
    const { model, plan } = prep();
    const i = plan.soldiers.findIndex((s) => s.role === 'assault');
    const before = model.baseResources()!['ammo.rifle'] + model.spare(i);
    const toSoldier = model.check({ entry: { kind: 'res', id: 'ammo.rifle' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 1 });
    const after = model.apply({ entry: { kind: 'res', id: 'ammo.rifle' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 1 });
    if (toSoldier.ok) {
      expect(after.spare(i)).toBe(model.spare(i) + 1);
      expect(after.baseResources()!['ammo.rifle'] + after.spare(i)).toBe(before);
      expect(toSoldier.deltaKg).toBeCloseTo(0.5);
    }
    expect(model.check({ entry: { kind: 'res', id: 'ammo.dmr' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 1 })).toMatchObject({ ok: false, reason: 'Takes M4 mags only' });
    expect(model.check({ entry: { kind: 'res', id: 'medkit' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 1 })).toMatchObject({ ok: false, reason: 'Medkits stay in the squad pack' });
    expect(model.check({ entry: { kind: 'res', id: 'ammo.rifle' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 99 }).ok).toBe(false);
    expect(model.check({ entry: { kind: 'res', id: 'scrap' }, from: { kind: 'base' }, to: { kind: 'squad' }, amount: 1 })).toMatchObject({ ok: false, reason: 'Only ammo and medkits go on an expedition' });
  });

  it('Prepare: overload cannot be created and gives the kg over', () => {
    const base0 = richBase();
    const base = { ...base0, stock: { ...base0.stock, medkit: 200 } };
    const plan = autoFill(base, squadOptions(base, 'r'));
    const model = planModel(base, plan);
    const c = model.check({ entry: { kind: 'res', id: 'medkit' }, from: { kind: 'base' }, to: { kind: 'squad' }, amount: 150 });
    expect(c.ok).toBe(false);
    expect(c.reason).toMatch(/^Too heavy: \+\d+\.\d kg over$/);
  });

  it('Prepare gear: equip from base, move back, stock of items respected', () => {
    const { model, plan } = prep();
    const medic = plan.soldiers.findIndex((s) => s.role === 'medic');
    const m1 = model.apply({ entry: { kind: 'item', id: 'field-bandage' }, from: { kind: 'base' }, to: { kind: 'slot', index: medic, slot: 'utilityA' }, amount: 1 });
    expect(dollCells(m1.soldiers()[medic]).find((c) => c.id === 'utilityA')?.item).toBe('field-bandage');
    expect(m1.baseItems()).not.toContain('field-bandage');
    const m2 = m1.apply({ entry: { kind: 'item', id: 'field-bandage' }, from: { kind: 'slot', index: medic, slot: 'utilityA' }, to: { kind: 'base' }, amount: 1 });
    expect(m2.baseItems()).toContain('field-bandage');
    // Weapon slot can never be emptied.
    expect(model.check({ entry: { kind: 'item', id: plan.soldiers[0].equipment.weapon }, from: { kind: 'slot', index: 0, slot: 'weapon' }, to: { kind: 'base' }, amount: 1 }).ok).toBe(false);
  });

  it('run moves: squad pack <-> soldier through ShiftMags, no base, medkits stay', () => {
    const base = richBase();
    let run = startExpedition(base, autoFill(base, squadOptions(base, 'r')), 'r')!.run;
    run = applyRunAction(run, { type: 'DevAddAmmo' });
    const model = runModel(run);
    const i = run.roster.findIndex((s) => s.role === 'assault');
    expect(model.check({ entry: { kind: 'res', id: 'ammo.rifle' }, from: { kind: 'base' }, to: { kind: 'soldier', index: i }, amount: 1 })).toMatchObject({ ok: false, reason: 'Base storage is not here during a run' });
    const fromSoldier = { entry: { kind: 'res' as const, id: 'ammo.rifle' as const }, from: { kind: 'soldier' as const, index: i }, to: { kind: 'squad' as const }, amount: 1 };
    if (run.roster[i].ammo.spare > 0) {
      expect(model.actionsFor(fromSoldier)).toEqual([{ type: 'ShiftMags', soldierId: run.roster[i].id, delta: -1 }]);
      const after = model.apply(fromSoldier);
      expect(after.spare(i) + (after.squadResources()['ammo.rifle'] ?? 0)).toBe(model.spare(i) + (model.squadResources()['ammo.rifle'] ?? 0));
    }
    expect(model.check({ entry: { kind: 'res', id: 'medkit' }, from: { kind: 'squad' }, to: { kind: 'soldier', index: i }, amount: 1 }).reason).toBe('Medkits stay in the squad pack');
  });
});

describe('transfer controller (15c)', () => {
  it('pick -> place, refused places keep the pick with a reason, cancel resets', () => {
    const { model, plan } = prep();
    const i = plan.soldiers.findIndex((s) => s.role === 'assault');
    let s = pick({ kind: 'base' }, { kind: 'res', id: 'ammo.dmr' }, 3, 1);
    const bad = place(s, { kind: 'soldier', index: i }, model);
    expect(bad.move).toBeNull();
    expect(bad.state.mode).toBe('picked');
    expect(bad.check?.reason).toBe('Takes M4 mags only');
    s = cancel();
    expect(s).toEqual(IDLE);
    expect(place(IDLE, { kind: 'squad' }, model).move).toBeNull();
    const medkit = pick({ kind: 'base' }, { kind: 'res', id: 'medkit' }, 1);
    const ok = place(medkit, { kind: 'squad' }, model);
    expect(ok.move).not.toBeNull();
    expect(ok.state).toEqual(IDLE);
    expect(validTargets(medkit, model, allLocations(model))).toEqual([{ kind: 'squad' }]);
  });

  it('quick move: base gear -> current soldier slot, base ammo -> current soldier pack, pack -> base', () => {
    const { model, plan } = prep();
    const medic = plan.soldiers.findIndex((s) => s.role === 'medic');
    expect(quickTarget({ kind: 'base' }, { kind: 'item', id: 'field-bandage' }, 1, medic, model)).toEqual({ kind: 'slot', index: medic, slot: 'utilityA' });
    expect(quickTarget({ kind: 'base' }, { kind: 'res', id: 'medkit' }, 1, medic, model)).toEqual({ kind: 'squad' });
    expect(quickTarget({ kind: 'soldier', index: medic }, { kind: 'res', id: 'ammo.pdw' }, 1, medic, model)).toEqual({ kind: 'base' });
  });

  it('stack split arithmetic has no negatives or NaN', () => {
    expect(splitAmounts(7)).toEqual({ one: 1, half: 3, all: 7 });
    expect(splitAmounts(1)).toEqual({ one: 1, half: 1, all: 1 });
    expect(splitAmounts(0)).toEqual({ one: 0, half: 0, all: 0 });
    expect(splitAmounts(Number.NaN)).toEqual({ one: 0, half: 0, all: 0 });
    expect(clampAmount(-3, 5)).toBe(1);
    expect(clampAmount(9, 5)).toBe(5);
    expect(clampAmount(Number.NaN, 0)).toBe(0);
  });

  it('undo / redo keep at most 20 steps', () => {
    let h = history(0);
    for (let i = 1; i <= 25; i++) h = push(h, i);
    let n = 0;
    while (h.past.length) {
      h = undoH(h);
      n++;
    }
    expect(n).toBe(20);
    expect(h.present).toBe(5);
    expect(redoH(h).present).toBe(6);
    expect(push(undoH(push(history(1), 2)), 3).future).toEqual([]);
  });

  it('grid layout grows by rows and counts empty cells', () => {
    expect(gridLayout(0, 6, 24)).toEqual({ columns: 6, rows: 4, cells: 24, empty: 24 });
    expect(gridLayout(25, 6, 24)).toEqual({ columns: 6, rows: 5, cells: 30, empty: 5 });
    expect(gridLayout(3, 6)).toEqual({ columns: 6, rows: 1, cells: 6, empty: 3 });
    expect(gridMove(0, 'ArrowLeft', 6, 12)).toBe(0);
    expect(gridMove(0, 'ArrowDown', 6, 12)).toBe(6);
    expect(gridMove(10, 'ArrowDown', 6, 12)).toBe(10);
  });
});

describe('inventory session (15c)', () => {
  it('tap to pick, tap to place, undo and redo restore the model', async () => {
    const { invSession } = await import('../src/ui/inventory/session');
    const { resCell } = await import('../src/ui/inventory/cellView');
    const { model } = prep();
    let changes = 0;
    const s = invSession(model, () => changes++);
    const src = resCell({ kind: 'base' }, 'medkit', 1, 0);
    const dst = { ...src, key: 'squad#x', loc: { kind: 'squad' } as const, entry: null, state: 'empty' as const };
    const before = model.squadResources().medkit ?? 0;
    s.tap(src);
    expect(s.pick().mode).toBe('picked');
    s.tap(dst);
    expect(s.pick().mode).toBe('idle');
    expect(s.model().squadResources().medkit).toBe(before + 1);
    s.undo();
    expect(s.model().squadResources().medkit ?? 0).toBe(before);
    expect(s.canRedo()).toBe(true);
    s.redo();
    expect(s.model().squadResources().medkit).toBe(before + 1);
    expect(changes).toBe(4);
  });

  it('a refused drop leaves the model and gives a reason', async () => {
    const { invSession } = await import('../src/ui/inventory/session');
    const { resCell } = await import('../src/ui/inventory/cellView');
    const { model, plan } = prep();
    const i = plan.soldiers.findIndex((x) => x.role === 'assault');
    const s = invSession(model, () => undefined);
    const src = resCell({ kind: 'base' }, 'ammo.dmr', 1, 0);
    const dst = { ...src, key: 'k', loc: { kind: 'soldier', index: i } as const, entry: null, state: 'empty' as const };
    expect(s.drop(src, dst)).toBe(false);
    expect(s.lastRefusal()).toBe('Takes M4 mags only');
    expect(s.model()).toBe(model);
  });
});
