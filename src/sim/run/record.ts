import type { RecordEventType } from '../../data/recordEvents';

/** One line in a soldier's service record timeline (TASK 11f). Text comes from i18n by `type`. */
export interface RecordEvent {
  /** Missions completed by the run when it happened (0 = before the first). */
  missionIndex: number;
  nodeId: string | null;
  type: RecordEventType;
  params: Record<string, string | number>;
}

/** Per-soldier career totals (TASK 11f). Plain JSON, kept in the run save. */
export interface ServiceRecord {
  missions: number;
  kills: number;
  shots: number;
  hits: number;
  damageDealt: number;
  damageTaken: number;
  timesWounded: number;
  /** Mission with the most kills: run mission index and kills. */
  bestMission: { missionIndex: number; nodeId: string; kills: number } | null;
  xpHistory: { missionIndex: number; xp: number }[];
  events: RecordEvent[];
}

export function emptyRecord(): ServiceRecord {
  return { missions: 0, kills: 0, shots: 0, hits: 0, damageDealt: 0, damageTaken: 0, timesWounded: 0, bestMission: null, xpHistory: [], events: [] };
}
