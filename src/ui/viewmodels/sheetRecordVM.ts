import { t } from '../../i18n/en';
import type { RecordEvent } from '../../sim/run/record';
import type { SoldierState } from '../../sim/run/types';
import { formatTime } from '../format/time';

const R = () => t.soldier.sheet.record;

export interface RecordVM {
  totals: [string, string][];
  xpHistory: string[];
  /** Oldest first: "M3: Promoted to Rank 1." */
  timeline: { mission: string; text: string; type: RecordEvent['type'] }[];
  /** Memorial: where and how they fell. */
  fell: string | null;
}

const pctOf = (hits: number, shots: number) => (shots > 0 ? `${Math.round((hits / shots) * 100)}%` : '-');

/** Event text from i18n; params made readable (rank names, zombie names, time). */
export function eventText(e: RecordEvent): string {
  const p = e.params;
  const params: Record<string, string | number | undefined> = { ...p };
  if (e.type === 'promoted') params.rank = t.soldier.ranks[Number(p.rank)] ?? String(p.rank);
  if (e.type === 'fell') {
    params.by = p.by ? t.zombies[p.by as keyof typeof t.zombies]?.toLowerCase() : undefined;
    params.time = p.second ? formatTime(Number(p.second)) : undefined;
  }
  return t.soldier.record[e.type](params);
}

export function recordVM(s: SoldierState, fallenAt: string | null = null): RecordVM {
  const r = s.record;
  const T = R();
  const timeline = [...r.events]
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.missionIndex - b.e.missionIndex || a.i - b.i)
    .map(({ e }) => ({ mission: T.mission(e.missionIndex), text: eventText(e), type: e.type }));
  const fellEvent = [...r.events].reverse().find((e) => e.type === 'fell');
  return {
    totals: [
      [T.missions, String(r.missions)],
      [T.kills, String(r.kills)],
      [T.accuracy, pctOf(r.hits, r.shots)],
      [T.damageDealt, String(Math.round(r.damageDealt))],
      [T.damageTaken, String(Math.round(r.damageTaken))],
      [T.wounded, String(r.timesWounded)],
      [T.best, r.bestMission ? T.bestValue(r.bestMission.missionIndex, r.bestMission.kills) : T.none],
    ],
    xpHistory: r.xpHistory.map((x) => T.xpLine(x.missionIndex, x.xp)),
    timeline,
    fell: fallenAt !== null ? T.fell(fallenAt, fellEvent?.params.by ? T.killedBy(String(t.zombies[fellEvent.params.by as keyof typeof t.zombies] ?? fellEvent.params.by).toLowerCase()) : '') : null,
  };
}
