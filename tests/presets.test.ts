import { describe, expect, it } from 'vitest';
import { createBase, parseBase } from '../src/sim/base/base';
import { autoFill, checkPlan, planEquip, planItems, planResources, squadOptions } from '../src/sim/base/provision';
import { applyPreset, renamePreset, savePreset } from '../src/sim/base/presets';
import type { BaseState } from '../src/sim/base/types';

function rich(): BaseState {
  const b = createBase('presets');
  return { ...b, stock: { ...b.stock, 'ammo.rifle': 20, 'ammo.dmr': 10, 'ammo.pdw': 10, medkit: 6 }, armory: ['vest-light', 'field-bandage', 'suppressor'] };
}

describe('loadout presets (15e)', () => {
  it('v1 saves migrate to v2 with no presets and nothing lost', () => {
    const b = rich();
    const v1 = { ...b, version: 1 } as unknown as Record<string, unknown>;
    delete v1.loadoutPresets;
    const parsed = parseBase(JSON.parse(JSON.stringify(v1)))!;
    expect(parsed.version).toBe(2);
    expect(parsed.loadoutPresets).toEqual([]);
    expect(parsed.stock).toEqual(b.stock);
    expect(parsed.armory).toEqual(b.armory);
    expect(parseBase({ ...b, loadoutPresets: [{ id: 'Z', name: '', preset: {} }] })!.loadoutPresets).toEqual([]);
  });

  it('save keeps A/B/C order and names; rename trims', () => {
    const base = rich();
    const plan = autoFill(base, squadOptions(base, 'r'));
    let b = savePreset(base, 'C', plan);
    b = savePreset(b, 'A', plan, 'Quiet');
    expect(b.loadoutPresets.map((p) => [p.id, p.name])).toEqual([['A', 'Quiet'], ['C', '']]);
    b = renamePreset(b, 'C', '  Heavy load and lots of ammo  ');
    expect(b.loadoutPresets[1].name).toBe('Heavy load and l');
    expect(savePreset(b, 'A', plan).loadoutPresets[0].name).toBe('Quiet');
  });

  it('apply restores the loadout when stock covers it', () => {
    const base = rich();
    let plan = autoFill(base, squadOptions(base, 'r'));
    const medic = plan.soldiers.findIndex((s) => s.role === 'medic');
    if (medic >= 0 && plan.soldiers[medic].equipment.utility.length) plan = planEquip(base, plan, medic, 'utility', 0, 'field-bandage') ?? plan;
    const saved = savePreset(base, 'A', plan).loadoutPresets[0].preset;
    const r = applyPreset(base, autoFill(base, plan.soldiers.map((s) => ({ ...s, equipment: { ...s.equipment, utility: s.equipment.utility.map(() => null) } }))), saved);
    expect(r.missing).toEqual({ resources: {}, items: [] });
    expect(r.plan.spareMags).toEqual(plan.spareMags);
    expect(planItems(r.plan).sort()).toEqual(planItems(plan).sort());
    expect(checkPlan(base, r.plan).errors).toEqual([]);
  });

  it('apply with short stock takes what it can and lists the rest', () => {
    const base = rich();
    const plan = autoFill(base, squadOptions(base, 'r'));
    const preset = { soldiers: plan.soldiers.map(() => ({ spareMags: 9, items: ['vest-heavy' as const] })), pack: { medkit: 50 } };
    const r = applyPreset(base, plan, preset);
    expect(r.missing.items.length).toBe(plan.soldiers.length);
    expect(r.missing.resources.medkit).toBeGreaterThan(0);
    const used = planResources(r.plan, base.stock);
    for (const [id, n] of Object.entries(used)) expect(n).toBeLessThanOrEqual(base.stock[id as keyof typeof base.stock] + plan.soldiers.length);
    expect(checkPlan(base, r.plan).errors.filter((e) => e === 'stock' || e === 'items' || e === 'spareCap')).toEqual([]);
  });
});
