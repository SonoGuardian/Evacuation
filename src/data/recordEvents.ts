/**
 * Service record events (TASK 11f): which notable moments get a line in a soldier's record. Rules are
 * data; text is i18n (enSoldier.record.events).
 */
export type RecordEventType =
  | 'joined'
  | 'recruited'
  | 'promoted'
  | 'firstKill'
  | 'killStreak'
  | 'wounded'
  | 'closeCall'
  | 'carriedItem'
  | 'silentMission'
  | 'fell';

export const RECORD_RULES = {
  /** Most events kept per soldier (oldest dropped first, except 'joined'/'recruited'). */
  maxEvents: 30,
  /** Kills in one mission that count as a streak. */
  killStreak: 5,
  /** Ended a mission alive at or below this HP fraction. */
  closeCallHpPct: 0.1,
  /** Took at least this fraction of max HP as damage in one mission = "wounded". */
  woundedDamagePct: 0.25,
} as const;
