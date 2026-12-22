import type { AttributeId } from './attributes';
import type { StatModifiers } from './modifiers';

/**
 * How attributes change stats (TASK 11b), per point away from the baseline 5. Initial values; tune
 * after playtests.
 */
export const ATTRIBUTE_EFFECTS: Record<AttributeId, StatModifiers> = {
  aim: { accuracyPct: 0.03 },
  reflex: { reloadPct: -0.04 },
  toughness: { maxHpPct: 0.04 },
  perception: { sightPct: 0.03, detectPct: 0.04 },
  stealth: { footstepNoisePct: -0.05, wakeRadiusPct: -0.04 },
};

/** Effective values are clamped so stacking can never break the game. Fractions are of the base value. */
export const STAT_LIMITS = {
  maxHpMul: [0.7, 1.6],
  accuracyMul: [0.75, 1.35],
  reloadMul: [0.6, 1.4],
  speedMul: [0.8, 1.15],
  sightMul: [0.8, 1.3],
  detectMul: [0.8, 1.3],
  stepNoiseMul: [0.4, 1.4],
  wakeRadiusMul: [0.6, 1.3],
  damageTakenMul: [0.6, 1.2],
  weaponNoiseMul: [0.4, 1],
  damageMul: [0.8, 1.2],
  magazineMul: [1, 1.5],
  /** Medkit channel can't drop below this many seconds. */
  minMedkitSeconds: 1,
} as const;
