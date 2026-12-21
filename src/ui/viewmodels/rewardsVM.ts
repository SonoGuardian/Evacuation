import { RUN } from '../../data/run';
import type { WeaponId } from '../../data/weapons';
import { t } from '../../i18n/en';
import type { RunState } from '../../sim/run/types';
import { currentNode } from '../../sim/run/reducer';
import { weaponOf } from '../../sim/run/roster';

export interface RewardRow {
  label: string;
  before: number;
  after: number;
}

export interface RewardsVM {
  /** "+4 mags" etc., or null when nothing was earned. */
  reward: string | null;
  bonuses: string[];
  rows: RewardRow[];
  newSoldier: string | null;
  note: string | null;
}

/** Reserve before -> after for this mission's result, from the pure reducer preview. */
export function buildRewards(before: RunState, after: RunState): RewardsVM {
  const R = t.report.rewards;
  const last = after.lastResult;
  const node = currentNode(before);
  const result = last?.result;
  const bonuses: string[] = [];
  if (result && result.outcome === 'success') {
    if (node?.mission?.objective === 'retrieve' && node.reward) bonuses.push(R.retrieveBonus);
    if (last?.silent) bonuses.push(R.silentBonus(result.stats.shots, RUN.silentShotsThreshold, RUN.silentMultiplier));
  }
  const rows: RewardRow[] = [];
  const weapons = (Object.keys(before.reserve.mags) as WeaponId[]).filter(
    (w) => (before.reserve.mags[w] ?? 0) > 0 || (after.reserve.mags[w] ?? 0) > 0 || after.roster.some((s) => weaponOf(s) === w),
  );
  for (const w of weapons) rows.push({ label: R.mags(t.weapons[w]), before: before.reserve.mags[w] ?? 0, after: after.reserve.mags[w] ?? 0 });
  rows.push({ label: R.medkits, before: before.reserve.medkits, after: after.reserve.medkits });
  const joined = after.roster.find((s) => !before.roster.some((b) => b.id === s.id));
  const survivorAsMedkit = last?.reward?.kind === 'survivor' && !joined;
  return {
    reward: last?.reward ? t.run.rewards[last.reward.kind](last.reward.amount) : null,
    bonuses,
    rows,
    newSoldier: joined ? R.newSoldier(joined.callsign, t.roles[joined.role].name) : null,
    note: !last?.reward ? R.none : survivorAsMedkit ? R.survivorAsMedkit : null,
  };
}
