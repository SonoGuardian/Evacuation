import { describe, expect, it } from 'vitest';
import { RESOURCE_IDS } from '../src/data/resources';
import { applyBaseAction } from '../src/sim/base/actions';
import { createBase } from '../src/sim/base/base';
import { autoFill, checkPlan, draftCandidates, fromLastLoadout, planEquip, planResources, squadOptions, startExpedition } from '../src/sim/base/provision';
import type { BaseState } from '../src/sim/base/types';
import { applyRunAction } from '../src/sim/run/reducer';
import { getWeapon } from '../src/data/weapons';
import { weaponOf } from '../src/sim/run/roster';

const withBarracks = (): BaseState => {
  const b0 = createBase('shelter-1');
  const b = { ...b0, stock: { ...b0.stock, scrap: 10, parts: 4 } };
  return applyBaseAction(b, { type: 'Build', moduleId: 'barracks', slot: 1 });
};

describe('expedition provisioning (TASK 13e)', () => {
  it('draft candidates are deterministic and cover every role', () => {
    const a = draftCandidates(withBarracks());
    expect(a).toHaveLength(6);
    expect(JSON.stringify(draftCandidates(withBarracks()))).toBe(JSON.stringify(a));
    expect(new Set(a.map((s) => s.role))).toEqual(new Set(['assault', 'marksman', 'medic']));
    expect(new Set(a.map((s) => s.callsign)).size).toBe(6);
    const next = { ...withBarracks(), stats: { ...withBarracks().stats, runsStarted: 1 } };
    expect(JSON.stringify(draftCandidates(next))).not.toBe(JSON.stringify(a));
    expect(draftCandidates(createBase('x'))).toHaveLength(0);
  });

  it('auto-fill stays within stock and capacity and can start', () => {
    const base = createBase('s');
    const plan = autoFill(base, squadOptions(base, 'run-1'));
    const check = checkPlan(base, plan);
    expect(check.errors).toEqual([]);
    const need = planResources(plan);
    for (const id of RESOURCE_IDS) expect(need[id]).toBeLessThanOrEqual(base.stock[id]);
    plan.soldiers.forEach((s, i) => expect(plan.spareMags[i]).toBeLessThanOrEqual(getWeapon(weaponOf(s)).spareMagazines));
    expect(plan.pack.medkit).toBe(2);
    expect(check.loadKg).toBeLessThanOrEqual(check.capacityKg);
  });

  it('starting takes exactly the provisioned stock plus rations', () => {
    const base = createBase('s');
    const plan = autoFill(base, squadOptions(base, 'run-1'));
    const need = planResources(plan);
    const res = startExpedition(base, plan, 'run-1')!;
    for (const id of RESOURCE_IDS) expect(res.base.stock[id]).toBe(base.stock[id] - need[id] - (id === 'rations' ? 4 : 0));
    expect(res.base.stats.runsStarted).toBe(1);
    expect(res.run.provisioned?.rations).toBe(4);
    expect(res.run.pack.resources.medkit).toBe(2);
    expect(res.run.roster.map((s) => s.ammo.spare)).toEqual(plan.spareMags);
    expect(res.base.lastLoadout?.soldiers.map((s) => s.spareMags)).toEqual(plan.spareMags);
    expect(fromLastLoadout(res.base, squadOptions(res.base, 'run-2'))).toBeNull(); // stock no longer covers it
  });

  it('refuses invalid plans: too many, overloaded, short stock, missing items', () => {
    const base = createBase('s');
    const soldiers = squadOptions(base, 'r');
    expect(checkPlan(base, { soldiers: [...soldiers, soldiers[0]], spareMags: [0, 0, 0, 0, 0], pack: {} }).errors).toContain('tooMany');
    expect(checkPlan(base, { soldiers, spareMags: [0, 0, 0, 0], pack: { scrap: 40 } }).errors).toContain('overloaded');
    expect(checkPlan(base, { soldiers, spareMags: [0, 0, 0, 0], pack: { medkit: 9 } }).errors).toContain('stock');
    const plan = autoFill(base, soldiers);
    expect(planEquip(base, plan, 0, 'utility', 0, 'suppressor')).toBeNull(); // not in the armory
    const armed = planEquip({ ...base, armory: ['suppressor'] }, plan, 0, 'utility', 0, 'suppressor');
    expect(armed).not.toBeNull();
    expect(planEquip({ ...base, armory: ['suppressor'] }, armed!, 1, 'utility', 0, 'suppressor')).toBeNull(); // only one
    expect(startExpedition(base, { soldiers, spareMags: [0, 0, 0, 0], pack: { scrap: 40 } }, 'r')).toBeNull();
  });

  it('a rations shortage makes the last soldiers start weak', () => {
    const base = createBase('s');
    base.stock.rations = 2;
    const plan = autoFill(base, squadOptions(base, 'r'));
    const check = checkPlan(base, plan);
    expect(check.rationsShort).toBe(2);
    expect(check.warnings).toContain('rations');
    const { run, base: after } = startExpedition(base, plan, 'r')!;
    expect(after.stock.rations).toBe(0);
    const hp = run.roster.map((s) => s.hp / s.maxHp);
    expect(hp.slice(0, 2)).toEqual([1, 1]);
    expect(hp[2]).toBeCloseTo(0.7, 1);
    expect(hp[3]).toBeCloseTo(0.7, 1);
  });

  it('warns (does not block) without a medic', () => {
    const base = withBarracks();
    const noMedic = draftCandidates(base).filter((s) => s.role !== 'medic').slice(0, 4);
    const check = checkPlan(base, autoFill(base, noMedic));
    expect(check.warnings).toContain('noMedic');
    expect(check.errors).toEqual([]);
  });

  it('briefing redistribution moves magazines and keeps totals', () => {
    const base = createBase('s');
    const { run } = startExpedition(base, autoFill(base, squadOptions(base, 'r')), 'r')!;
    const s = run.roster[0];
    const total = (r: typeof run) => r.roster[0].ammo.spare + r.pack.resources['ammo.rifle'];
    const moved = applyRunAction(run, { type: 'ShiftMags', soldierId: s.id, delta: -2 });
    expect(moved.roster[0].ammo.spare).toBe(s.ammo.spare - 2);
    expect(total(moved)).toBe(total(run));
    expect(applyRunAction(run, { type: 'ShiftMags', soldierId: s.id, delta: 99 })).toBe(run);
  });
});

describe('emergency issue', () => {
  it('an empty armory still arms the squad with one free loaded magazine each', () => {
    const base0 = createBase('empty-armory');
    const base = { ...base0, stock: { ...base0.stock, 'ammo.rifle': 0, 'ammo.dmr': 0, 'ammo.pdw': 0 } };
    const plan = { soldiers: squadOptions(base, 'seed').slice(0, 4), spareMags: [0, 0, 0, 0], pack: {} };
    expect(checkPlan(base, plan).errors).toEqual([]);
    const started = startExpedition(base, plan, 'seed');
    expect(started).not.toBeNull();
    expect(started!.base.stock['ammo.rifle']).toBe(0);
    expect(started!.run.roster.every((s) => s.ammo.loaded > 0)).toBe(true);
    // Spare magazines still need stock.
    expect(checkPlan(base, { ...plan, spareMags: [1, 0, 0, 0] }).errors).toContain('stock');
  });
});
