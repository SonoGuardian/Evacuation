/**
 * Experience (TASK 11d). Mission XP per soldier, computed from the mission report's unit stats.
 * Rank thresholds are in ranks.ts (`xpToNext`). Tune with `npm run playtest` (promotion rate).
 */
export const XP = {
  /** Per kill, times the node tier's factor below. */
  kill: 1,
  /** Kill multiplier by run tier (index = tier - 1; the final is tier 5). */
  killTierFactor: [1, 1.1, 1.25, 1.4, 1.5] as readonly number[],
  /** Alive at the end of the mission. */
  survived: 6,
  /** Mission succeeded (every survivor). */
  objective: 4,
  /** Mission was silent (every survivor). */
  silent: 4,
  /** Per container searched by this soldier, up to `searchedCap` XP per mission. */
  searched: 0.5,
  searchedCap: 2,
  /** Carried an objective item out. */
  carried: 3,
} as const;

export type XpSource = 'kills' | 'survived' | 'objective' | 'silent' | 'searched' | 'carried';
export const XP_SOURCES: readonly XpSource[] = ['kills', 'survived', 'objective', 'silent', 'searched', 'carried'];
