import type { StatModifiers } from './modifiers';

/**
 * Ranks (TASK 11b/11d). Index = rank. `xpToNext` is the XP needed to go from this rank to the next
 * (null at max rank). Bonuses are cumulative totals at that rank, not per-step increments. Names in
 * i18n (enSoldier.ranks), one key per rank so titles can be added later.
 */
export interface RankDef {
  xpToNext: number | null;
  bonuses: StatModifiers;
  /** Equipment slots open at this rank. */
  unlocks: { utilitySlots: number; armor: boolean };
}

// xpToNext tuned with `npm run playtest` (TASK 11h): about one promotion per soldier per 2 missions.
const per = (n: number): StatModifiers => (n === 0 ? {} : { maxHpPct: 0.03 * n, accuracyPct: 0.02 * n });

export const RANKS: readonly RankDef[] = [
  { xpToNext: 26, bonuses: per(0), unlocks: { utilitySlots: 1, armor: false } },
  { xpToNext: 34, bonuses: per(1), unlocks: { utilitySlots: 1, armor: false } },
  { xpToNext: 42, bonuses: per(2), unlocks: { utilitySlots: 2, armor: false } },
  { xpToNext: 52, bonuses: per(3), unlocks: { utilitySlots: 2, armor: true } },
  { xpToNext: 64, bonuses: per(4), unlocks: { utilitySlots: 2, armor: true } },
  { xpToNext: null, bonuses: per(5), unlocks: { utilitySlots: 2, armor: true } },
];

export const MAX_RANK = RANKS.length - 1;
export const MAX_UTILITY_SLOTS = Math.max(...RANKS.map((r) => r.unlocks.utilitySlots));

export function rankDef(rank: number): RankDef {
  return RANKS[Math.max(0, Math.min(MAX_RANK, rank))];
}
