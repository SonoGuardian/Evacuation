/**
 * Stat modifiers (TASK 11b): what attributes, ranks, traits and items change. Fractions add up
 * (0.04 = +4%); `*Mul` values multiply; `*Tiles` / `*Sec` add flat amounts. Every field is optional and
 * absent means no change, so an empty object is "exactly the role's base stats".
 */
export interface StatModifiers {
  maxHpPct?: number;
  accuracyPct?: number;
  /** Extra accuracy only in the long range band (beyond the weapon's optimal range). */
  longRangeAccuracyPct?: number;
  reloadPct?: number;
  speedPct?: number;
  sightPct?: number;
  sightTiles?: number;
  /** How far this soldier notices idle (not hunting) zombies first, as a fraction. */
  detectPct?: number;
  footstepNoisePct?: number;
  /** Radius at which this soldier wakes sleepers. */
  wakeRadiusPct?: number;
  damageTakenPct?: number;
  weaponNoiseMul?: number;
  damageMul?: number;
  rangeTiles?: number;
  magazinePct?: number;
  medkitChannelSec?: number;
}

export type ModifierKey = keyof StatModifiers;
