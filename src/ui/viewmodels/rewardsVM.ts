import { rewardText } from '../run/rewardText';
import { shownResources } from './runVM';
import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import type { RunState } from '../../sim/run/types';
import { currentNode } from '../../sim/run/reducer';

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
    if ((node?.mission?.objective === 'retrieve' || node?.mission?.objective === 'collect') && node.reward) bonuses.push(R.retrieveBonus);
    if (last?.silent) bonuses.push(R.silentBonus(result.stats.shots, RUN.silentShotsThreshold, RUN.silentMultiplier));
  }
  const rows: RewardRow[] = [];
  for (const r of shownResources(after, before)) rows.push({ label: t.resources[r.id].short, before: before.pack.resources[r.id], after: after.pack.resources[r.id] });
  const joined = after.roster.find((s) => !before.roster.some((b) => b.id === s.id));
  const survivorAsMedkit = last?.reward?.kind === 'survivor' && !joined;
  return {
    reward: last?.reward ? rewardText(last.reward) : null,
    bonuses,
    rows,
    newSoldier: joined ? R.newSoldier(joined.callsign, t.roles[joined.role].name) : null,
    note: !last?.reward ? R.none : survivorAsMedkit ? R.survivorAsMedkit : null,
  };
}
