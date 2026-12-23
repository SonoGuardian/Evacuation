import { autoFill, type ExpeditionPlan, planEquip, squadOptions } from '../../sim/base/provision';
import type { BaseState } from '../../sim/base/types';
import { storageFixture } from './storageFixtures';

/** Gear screen fixtures (TASK 15g): `light`, `heavy`, `overloaded`, `empty`. */
export function gearFixture(name: string | null): { base: BaseState; plan: ExpeditionPlan } {
  const b0 = storageFixture('full');
  const base: BaseState = { ...b0, armory: [...b0.armory, 'vest-heavy', 'vest-light', 'boots-quiet'] };
  const soldiers = squadOptions(base, 'preview-gear').slice(0, 4).map((s) => ({ ...s, rank: Math.max(s.rank, 3), equipment: { ...s.equipment, utility: [null, null] } }));
  let plan = autoFill(base, soldiers);
  if (name === 'empty') return { base, plan: { ...plan, spareMags: plan.spareMags.map(() => 0), pack: {} } };
  if (name === 'light') return { base, plan: { ...plan, spareMags: plan.spareMags.map(() => 1), pack: { medkit: 1 } } };
  plan.soldiers.forEach((_, i) => {
    plan = planEquip(base, plan, i, 'armor', 0, i % 2 ? 'vest-light' : 'vest-heavy') ?? plan;
  });
  plan = planEquip(base, plan, 0, 'utility', 0, 'suppressor') ?? plan;
  if (name === 'overloaded') return { base, plan: { ...plan, pack: { ...plan.pack, medkit: base.stock.medkit, 'ammo.rifle': 10 } } };
  return { base, plan };
}
