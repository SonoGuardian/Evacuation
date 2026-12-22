import { rankDef } from '../../data/ranks';
import { XP_SOURCES } from '../../data/xp';
import { t } from '../../i18n/en';
import type { XpAward } from '../../sim/run/xp';

/** XP line for the mission end squad table (TASK 11d). */
export interface XpRowVM {
  total: string;
  breakdown: string[];
  /** "Promoted: Rank 0 → 1" or null. */
  promotion: string | null;
  /** Compact form for narrow cells: "→ Rank 1". */
  promotionShort: string | null;
  /** New bonuses and unlocks of the promotion, or null. */
  bonuses: string | null;
}

const pct = (n: number | undefined) => Math.round((n ?? 0) * 100);

/** What reaching `to` from `from` adds: cumulative bonus deltas plus newly opened slots. */
export function promotionBonuses(from: number, to: number): string {
  const a = rankDef(from);
  const b = rankDef(to);
  const parts = [t.soldier.xp.rankBonus(pct(b.bonuses.maxHpPct) - pct(a.bonuses.maxHpPct), pct(b.bonuses.accuracyPct) - pct(a.bonuses.accuracyPct))];
  if (b.unlocks.utilitySlots > a.unlocks.utilitySlots) parts.push(t.soldier.xp.unlockUtility);
  if (b.unlocks.armor && !a.unlocks.armor) parts.push(t.soldier.xp.unlockArmor);
  return parts.join(', ');
}

export function xpRow(award: XpAward | undefined): XpRowVM | null {
  if (!award) return null;
  const X = t.soldier.xp;
  const breakdown = XP_SOURCES.filter((k) => award.gained[k] > 0).map((k) => X.line(X.sources[k], award.gained[k]));
  const promoted = award.rankTo > award.rankFrom;
  return {
    total: X.gained(award.gained.total),
    breakdown,
    promotion: promoted ? X.promoted(t.soldier.ranks[award.rankFrom], t.soldier.ranks[award.rankTo]) : null,
    promotionShort: promoted ? X.promotedShort(t.soldier.ranks[award.rankTo]) : null,
    bonuses: promoted ? promotionBonuses(award.rankFrom, award.rankTo) : null,
  };
}
