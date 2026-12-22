import type { StatModifiers } from './modifiers';

/**
 * Traits (TASK 11b): stat-only for now. Stress traits are listed with `active: false` and never
 * assigned until morale exists. Names and descriptions in i18n (enSoldier.traits).
 */
export type TraitId = 'sharpEyed' | 'tough' | 'steadyHands' | 'lightFooted' | 'quickHands' | 'nervous' | 'steadyNerves';

export interface TraitDef {
  id: TraitId;
  active: boolean;
  modifiers: StatModifiers;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  sharpEyed: { id: 'sharpEyed', active: true, modifiers: { sightTiles: 1 } },
  tough: { id: 'tough', active: true, modifiers: { maxHpPct: 0.08 } },
  steadyHands: { id: 'steadyHands', active: true, modifiers: { accuracyPct: 0.04 } },
  lightFooted: { id: 'lightFooted', active: true, modifiers: { footstepNoisePct: -0.1 } },
  quickHands: { id: 'quickHands', active: true, modifiers: { reloadPct: -0.08 } },
  nervous: { id: 'nervous', active: false, modifiers: {} },
  steadyNerves: { id: 'steadyNerves', active: false, modifiers: {} },
};

export const TRAIT_RULES = {
  /** Most traits a soldier can have. */
  max: 2,
  /** Chance per slot that a new soldier rolls a trait (seeded). */
  chance: 0.35,
} as const;

export const ACTIVE_TRAITS: readonly TraitId[] = (Object.keys(TRAITS) as TraitId[]).filter((id) => TRAITS[id].active);
