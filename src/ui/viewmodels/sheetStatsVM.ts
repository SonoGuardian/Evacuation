import { ATTRIBUTE_IDS, type AttributeId } from '../../data/attributes';
import { MAX_RANK, rankDef } from '../../data/ranks';
import { ATTRIBUTE_EFFECTS } from '../../data/statRules';
import { NOISE } from '../../data/noise';
import { getWeapon } from '../../data/weapons';
import type { StatModifiers } from '../../data/modifiers';
import { t } from '../../i18n/en';
import { weaponOf } from '../../sim/run/roster';
import type { SoldierState } from '../../sim/run/types';
import { type EffectiveStats, type ModifierSource, baseStats, computeEffectiveStats } from '../../sim/stats';
import { promotionBonuses } from './xpVM';

const S = () => t.soldier.sheet;

export interface AttributeRowVM {
  id: AttributeId;
  name: string;
  value: number;
  /** 0..1 of the 1..10 scale. */
  fill: number;
  /** "Aim 7: +6% accuracy". */
  line: string;
}

export type Sign = 'better' | 'worse' | 'same';

export interface DerivedRowVM {
  id: string;
  label: string;
  base: string;
  final: string;
  sign: Sign;
  /** "better" / "worse" / "no change" (text, so it never relies on colour alone). */
  signText: string;
  /** Sources that changed it ("Aim", "Light vest"). */
  mods: string[];
}

const fmt = (n: number, digits = 1) => (Number.isInteger(n) ? String(n) : n.toFixed(digits));
const pct = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;

/** Effect text of one attribute at a value (5 = no change). */
export function attributeEffect(id: AttributeId, value: number): string {
  const d = value - 5;
  if (d === 0) return S().noEffect;
  const fx = ATTRIBUTE_EFFECTS[id];
  const parts: string[] = [];
  if (fx.accuracyPct) parts.push(`${pct(fx.accuracyPct * d)} accuracy`);
  if (fx.reloadPct) parts.push(`${pct(fx.reloadPct * d)} reload time`);
  if (fx.maxHpPct) parts.push(`${pct(fx.maxHpPct * d)} max HP`);
  if (fx.sightPct) parts.push(`${pct(fx.sightPct * d)} sight`);
  if (fx.footstepNoisePct) parts.push(`${pct(fx.footstepNoisePct * d)} footstep noise`);
  if (fx.wakeRadiusPct) parts.push(`${pct(fx.wakeRadiusPct * d)} wake radius`);
  return parts.join(', ');
}

export function attributeRows(s: SoldierState): AttributeRowVM[] {
  return ATTRIBUTE_IDS.map((id) => {
    const [name] = t.soldier.attributes[id];
    const value = s.attributes[id];
    return { id, name, value, fill: value / 10, line: S().attributeLine(name, value, attributeEffect(id, value)) };
  });
}

function sourceName(src: ModifierSource): string {
  switch (src.kind) {
    case 'attribute':
      return t.soldier.attributes[src.id as AttributeId][0];
    case 'rank':
      return t.soldier.ranks[src.id];
    case 'trait':
      return t.soldier.traits[src.id][0];
    case 'item':
      return t.soldier.items[src.id][0];
  }
}

type StatKey = keyof StatModifiers;
interface DerivedDef {
  id: keyof ReturnType<typeof S>['stats'];
  value: (e: EffectiveStats, s: SoldierState) => number;
  /** Higher is better? */
  up: boolean;
  keys: readonly StatKey[];
  /** Percent display (accuracy multipliers etc.). */
  asPct?: boolean;
  digits?: number;
  medicOnly?: boolean;
}

const acc = (s: SoldierState) => getWeapon(weaponOf(s)).accuracy;
const DERIVED: readonly DerivedDef[] = [
  { id: 'maxHp', value: (e) => e.maxHp, up: true, keys: ['maxHpPct'] },
  { id: 'moveSpeed', value: (e) => e.moveSpeed, up: true, keys: ['speedPct'], digits: 2 },
  { id: 'sightRange', value: (e) => e.sightRange, up: true, keys: ['sightPct', 'sightTiles'] },
  { id: 'accuracyOptimal', value: (e, s) => acc(s) * e.accuracyMul, up: true, keys: ['accuracyPct'], asPct: true },
  { id: 'accuracyLong', value: (e, s) => acc(s) * e.accuracyMul * e.longRangeAccuracyMul, up: true, keys: ['accuracyPct', 'longRangeAccuracyPct'], asPct: true },
  { id: 'reloadTime', value: (e) => e.reloadTime, up: false, keys: ['reloadPct'], digits: 2 },
  { id: 'magazine', value: (e) => e.magazine, up: true, keys: ['magazinePct'] },
  { id: 'range', value: (e) => e.range, up: true, keys: ['rangeTiles'] },
  { id: 'stepNoise', value: (e) => NOISE.gait.walk.stepNoiseRadius * e.stepNoiseMul, up: false, keys: ['footstepNoisePct'] },
  { id: 'weaponNoise', value: (e) => e.weaponNoiseRadius, up: false, keys: ['weaponNoiseMul'] },
  { id: 'damageTaken', value: (e) => e.damageTakenMul, up: false, keys: ['damageTakenPct'], asPct: true },
  { id: 'medkitSeconds', value: (e) => e.medkitSeconds, up: false, keys: ['medkitChannelSec'], medicOnly: true },
];

function show(d: DerivedDef, v: number): string {
  return d.asPct ? `${Math.round(v * 100)}%` : fmt(Math.round(v * 100) / 100, d.digits ?? 1);
}

function sign(d: DerivedDef, base: number, final: number): Sign {
  if (Math.abs(final - base) < 1e-6) return 'same';
  return final > base === d.up ? 'better' : 'worse';
}

/** Derived combat stats: base (role + weapon), modifiers that touched it, final value, better/worse. */
export function derivedRows(s: SoldierState): DerivedRowVM[] {
  const { stats, sources } = computeEffectiveStats(s);
  const base = baseStats(s.role);
  return DERIVED.filter((d) => !d.medicOnly || s.role === 'medic').map((d) => {
    const b = d.value(base, s);
    const f = d.value(stats, s);
    const sg = sign(d, b, f);
    const mods = sources.filter((x) => d.keys.some((k) => x.modifiers[k] !== undefined && x.modifiers[k] !== 0)).map((x) => sourceName(x.source));
    return { id: d.id, label: S().stats[d.id], base: show(d, b), final: show(d, f), sign: sg, signText: S()[sg], mods };
  });
}

/** One changed stat for the gear compare tooltip: "Shot noise (tiles) 14 → 7.7 (better)". */
export interface StatDeltaVM {
  label: string;
  from: string;
  to: string;
  sign: Sign;
  text: string;
}

/** Every derived stat that differs between two soldier states (gear compare). */
export function statDeltas(before: SoldierState, after: SoldierState): StatDeltaVM[] {
  const a = computeEffectiveStats(before).stats;
  const b = computeEffectiveStats(after).stats;
  return DERIVED.filter((d) => !d.medicOnly || before.role === 'medic').flatMap((d) => {
    const x = d.value(a, before);
    const y = d.value(b, after);
    if (Math.abs(x - y) < 1e-6) return [];
    const sg = sign(d, x, y);
    const label = S().stats[d.id];
    return [{ label, from: show(d, x), to: show(d, y), sign: sg, text: `${label} ${show(d, x)} → ${show(d, y)} (${S()[sg]})` }];
  });
}

/** "Rank bonuses: ..." and "Next: Rank 2 in 8 XP (...)". */
export function rankLines(s: SoldierState): { bonuses: string | null; next: string } {
  const bonuses = s.rank > 0 ? S().rankBonuses(promotionBonuses(0, s.rank)) : null;
  const need = rankDef(s.rank).xpToNext;
  if (s.rank >= MAX_RANK || need === null) return { bonuses, next: S().atMaxRank };
  return { bonuses, next: S().nextRank(t.soldier.ranks[s.rank + 1], Math.max(0, Math.ceil(need - s.xp)), promotionBonuses(s.rank, s.rank + 1)) };
}
