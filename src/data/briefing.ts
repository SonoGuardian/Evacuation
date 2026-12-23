import type { ObjectiveType } from './objectives';
import { NEAR_CAP_SHARE } from './shelterLayout';

/**
 * Briefing and node card data (TASK 15b) and readiness thresholds (TASK 15f). Display-only: none of
 * these change a rule.
 */
export type MissionLength = 'short' | 'medium' | 'long';

export const BRIEFING = {
  /** Expected length by map template (the 3 / 6 minute mission sizes of the design). */
  length: { block: 'short', district: 'medium', final: 'long' } as Record<string, MissionLength>,
  objectiveIcon: { reach: 'flag', retrieve: 'case', collect: 'search', clear: 'target', hold: 'shelter' } as Record<ObjectiveType, string>,
  /** Threat pips shown out of this many (the run map's risk scale). */
  threatMax: 4,
  /** HP share under which a soldier card shows "Wounded". */
  woundedHpPct: 0.5,
};

/** Readiness thresholds (TASK 15f). */
export const READINESS = {
  /** Fewer spare magazines than this per soldier is "low spare ammo". */
  lowSpareMagsPerSoldier: 2,
  /** Storage near cap: any resource at or above this share of its cap (same as the shelter badge). */
  nearCapShare: NEAR_CAP_SHARE,
};
