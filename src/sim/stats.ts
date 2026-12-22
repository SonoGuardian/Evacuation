import { ATTRIBUTES, ATTRIBUTE_IDS, type Attributes, baselineAttributes } from '../data/attributes';
import { type ItemId, getItem } from '../data/items';
import { MEDKIT } from '../data/medkit';
import type { ModifierKey, StatModifiers } from '../data/modifiers';
import { rankDef } from '../data/ranks';
import { type RoleId, getRole } from '../data/roles';
import { ATTRIBUTE_EFFECTS, STAT_LIMITS } from '../data/statRules';
import { TRAITS, type TraitId } from '../data/traits';
import { getWeapon } from '../data/weapons';

/** What a soldier is, for stats: everything computeEffectiveStats reads (a SoldierState fits). */
export interface StatSource {
  role: RoleId;
  attributes: Attributes;
  rank: number;
  traits: readonly TraitId[];
  equipment: { weapon: ItemId; armor: ItemId | null; utility: readonly (ItemId | null)[] };
}

/** Where a modifier came from (the character sheet lists them). */
export type ModifierSource = { kind: 'attribute'; id: string } | { kind: 'rank'; id: number } | { kind: 'trait'; id: TraitId } | { kind: 'item'; id: ItemId };

/** The numbers the sim uses for one soldier (TASK 11b). With default inputs they equal the role's base. */
export interface EffectiveStats {
  maxHp: number;
  moveSpeed: number;
  sightRange: number;
  /** Multiplies hit chance (before cover/moving and the global clamp). */
  accuracyMul: number;
  /** Extra multiplier beyond the weapon's optimal range. */
  longRangeAccuracyMul: number;
  reloadTime: number;
  magazine: number;
  range: number;
  damageMul: number;
  damageTakenMul: number;
  stepNoiseMul: number;
  wakeRadiusMul: number;
  /** Idle-zombie spotting reach multiplier for this soldier's own sight (see decisions). */
  detectMul: number;
  weaponNoiseRadius: number;
  medkitSeconds: number;
}

export interface StatBreakdown {
  stats: EffectiveStats;
  /** Every non-empty modifier with its source, for the sheet. */
  sources: { source: ModifierSource; modifiers: StatModifiers }[];
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

/** Sum modifiers; `*Mul` keys multiply, the rest add. */
export function combine(list: readonly StatModifiers[]): Required<StatModifiers> {
  const out: Required<StatModifiers> = {
    maxHpPct: 0, accuracyPct: 0, longRangeAccuracyPct: 0, reloadPct: 0, speedPct: 0, sightPct: 0, sightTiles: 0, detectPct: 0,
    footstepNoisePct: 0, wakeRadiusPct: 0, damageTakenPct: 0, weaponNoiseMul: 1, damageMul: 1, rangeTiles: 0, magazinePct: 0, medkitChannelSec: 0,
  };
  for (const m of list) {
    for (const [k, v] of Object.entries(m) as [ModifierKey, number][]) {
      if (k === 'weaponNoiseMul' || k === 'damageMul') out[k] *= v;
      else out[k] += v;
    }
  }
  return out;
}

function scaled(mods: StatModifiers, by: number): StatModifiers {
  const out: StatModifiers = {};
  for (const [k, v] of Object.entries(mods) as [ModifierKey, number][]) out[k] = v * by;
  return out;
}

/** All modifier sources of a soldier, in a stable order. */
export function modifierSources(s: StatSource): StatBreakdown['sources'] {
  const out: StatBreakdown['sources'] = [];
  for (const id of ATTRIBUTE_IDS) {
    const d = (s.attributes[id] ?? ATTRIBUTES.baseline) - ATTRIBUTES.baseline;
    if (d !== 0) out.push({ source: { kind: 'attribute', id }, modifiers: scaled(ATTRIBUTE_EFFECTS[id], d) });
  }
  const rank = rankDef(s.rank).bonuses;
  if (Object.keys(rank).length > 0) out.push({ source: { kind: 'rank', id: s.rank }, modifiers: rank });
  for (const id of s.traits) if (TRAITS[id]?.active) out.push({ source: { kind: 'trait', id }, modifiers: TRAITS[id].modifiers });
  for (const id of [s.equipment.armor, ...s.equipment.utility]) if (id) out.push({ source: { kind: 'item', id }, modifiers: getItem(id).modifiers });
  return out;
}

/**
 * Effective stats (TASK 11b): role base x attributes x rank x traits x equipment, clamped by
 * STAT_LIMITS. Pure. The sim (createWorld), the character sheet and tests all use this one function.
 */
export function computeEffectiveStats(s: StatSource): StatBreakdown {
  const role = getRole(s.role);
  const weapon = getWeapon(role.weaponId);
  const sources = modifierSources(s);
  const m = combine(sources.map((x) => x.modifiers));
  const L = STAT_LIMITS;
  const stats: EffectiveStats = {
    maxHp: Math.round(role.maxHp * clamp(1 + m.maxHpPct, L.maxHpMul)),
    moveSpeed: role.moveSpeed * clamp(1 + m.speedPct, L.speedMul),
    sightRange: role.sightRange * clamp(1 + m.sightPct, L.sightMul) + m.sightTiles,
    accuracyMul: clamp(1 + m.accuracyPct, L.accuracyMul),
    longRangeAccuracyMul: 1 + m.longRangeAccuracyPct,
    reloadTime: weapon.reloadTime * clamp(1 + m.reloadPct, L.reloadMul),
    magazine: Math.round(weapon.magazine * clamp(1 + m.magazinePct, L.magazineMul)),
    range: weapon.range + m.rangeTiles,
    damageMul: clamp(m.damageMul, L.damageMul),
    damageTakenMul: clamp(1 + m.damageTakenPct, L.damageTakenMul),
    stepNoiseMul: clamp(1 + m.footstepNoisePct, L.stepNoiseMul),
    wakeRadiusMul: clamp(1 + m.wakeRadiusPct, L.wakeRadiusMul),
    detectMul: clamp(1 + m.detectPct, L.detectMul),
    weaponNoiseRadius: weapon.noiseRadius * clamp(m.weaponNoiseMul, L.weaponNoiseMul),
    medkitSeconds: Math.max(L.minMedkitSeconds, MEDKIT.channelSeconds + m.medkitChannelSec),
  };
  return { stats, sources };
}

/** Stats of a soldier with no attributes, rank, traits or gear: exactly the pre-TASK-11 role stats. */
export function baseStats(role: RoleId): EffectiveStats {
  return computeEffectiveStats({ role, attributes: baselineAttributes(), rank: 0, traits: [], equipment: { weapon: getRole(role).weaponId, armor: null, utility: [] } }).stats;
}
