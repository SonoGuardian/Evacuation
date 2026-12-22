import { ATTRIBUTES, ATTRIBUTE_IDS, type Attributes } from '../../data/attributes';
import { BACKGROUNDS, type BackgroundId } from '../../data/backgrounds';
import { MAX_UTILITY_SLOTS } from '../../data/ranks';
import { type RoleId, getRole } from '../../data/roles';
import { ACTIVE_TRAITS, TRAIT_RULES, type TraitId } from '../../data/traits';
import { emptyRecord } from './record';
import { deriveSeed, pick, roll } from './seed';
import type { Equipment, SoldierState } from './types';

/** Role template plus seeded variance (-1..+2), clamped to 1..10. Pure and deterministic. */
export function rollAttributes(runSeed: string, soldierId: number, role: RoleId): Attributes {
  const t = getRole(role).attributeTemplate;
  const [lo, hi] = ATTRIBUTES.variance;
  const out = { ...t };
  for (const id of ATTRIBUTE_IDS) {
    const d = lo + (deriveSeed(runSeed, 'attr', soldierId, id) % (hi - lo + 1));
    out[id] = Math.max(ATTRIBUTES.min, Math.min(ATTRIBUTES.max, t[id] + d));
  }
  return out;
}

/** 0..TRAIT_RULES.max distinct active traits, seeded. */
export function rollTraits(runSeed: string, soldierId: number): TraitId[] {
  const out: TraitId[] = [];
  for (let i = 0; i < TRAIT_RULES.max; i++) {
    if (roll(runSeed, 'trait-roll', soldierId, i) >= TRAIT_RULES.chance) continue;
    const free = ACTIVE_TRAITS.filter((id) => !out.includes(id));
    if (free.length > 0) out.push(pick(free, runSeed, 'trait', soldierId, i));
  }
  return out;
}

/** A background, preferring ones that suggest this role (seeded). */
export function rollBackground(runSeed: string, soldierId: number, role: RoleId): BackgroundId {
  const fits = BACKGROUNDS.filter((b) => !b.suggestsRole || b.suggestsRole === role);
  return pick(fits, runSeed, 'background', soldierId).id;
}

export function defaultEquipment(role: RoleId): Equipment {
  return { weapon: getRole(role).weaponId, armor: null, utility: Array.from({ length: MAX_UTILITY_SLOTS }, () => null) };
}

/** The TASK 11 fields of a new soldier: rolled attributes, traits and background, rank 0, default gear. */
export function newSoldierFields(runSeed: string, id: number, role: RoleId, rollTraitsToo = true): Pick<SoldierState, 'attributes' | 'rank' | 'xp' | 'traits' | 'equipment' | 'record' | 'background'> {
  return {
    attributes: rollAttributes(runSeed, id, role),
    rank: 0,
    xp: 0,
    traits: rollTraitsToo ? rollTraits(runSeed, id) : [],
    equipment: defaultEquipment(role),
    record: emptyRecord(),
    background: rollBackground(runSeed, id, role),
  };
}
