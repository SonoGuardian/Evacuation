import { MODULE_EFFECTS, type ModuleId } from '../../data/modules';
import { RESOURCES, type Resources } from '../../data/resources';
import type { BaseState } from './types';

/** Level of a ready module (0 = not built or still being built). */
export function moduleLevel(base: Pick<BaseState, 'modules'>, id: ModuleId): number {
  const m = base.modules.find((x) => x.id === id);
  return m && !(m.readyIn && m.readyIn > 0) ? m.level : 0;
}

const pick = (arr: readonly number[], level: number) => arr[Math.min(level, arr.length - 1)];

/** Storage caps per resource (13b/13d): base caps x Storage multiplier, rounded down. */
export function stockCaps(base: Pick<BaseState, 'modules'>): Resources {
  const mul = pick(MODULE_EFFECTS.storageCapMul, moduleLevel(base, 'storage'));
  const out = {} as Resources;
  for (const r of RESOURCES) out[r.id] = Math.floor(r.stockCap * mul);
  return out;
}

/** Squad size for a run: Barracks L2+ allows 5 (4 otherwise). */
export function squadSizeCap(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.barracksSquadSize, moduleLevel(base, 'barracks'));
}

/** Draft candidates (0 = no Barracks: the starter squad is used). */
export function candidateCount(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.barracksCandidates, moduleLevel(base, 'barracks'));
}

/** Seconds added to the first reinforcement wave of each mission (Watchpost). */
export function reinforcementDelayBonus(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.watchpostDelaySec, moduleLevel(base, 'watchpost'));
}

/** Zombies fewer in the first reinforcement group (Watchpost L3). */
export function firstGroupSmaller(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.watchpostFirstGroupSmaller, moduleLevel(base, 'watchpost'));
}

/** Extra camp rest heal share (Infirmary), added to RUN.campRestHealPct. */
export function campHealBonus(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.infirmaryCampHealBonus, moduleLevel(base, 'infirmary'));
}

/** Rations produced after each won run (Pantry). */
export function pantryProduction(base: Pick<BaseState, 'modules'>): number {
  return pick(MODULE_EFFECTS.pantryRationsPerWin, moduleLevel(base, 'pantry'));
}
