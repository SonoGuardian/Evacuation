import { RECORD_RULES, type RecordEventType } from '../../data/recordEvents';
import type { UnitStats } from '../report';
import type { RecordEvent, ServiceRecord } from './record';
import type { MissionResult, SoldierState } from './types';
import type { XpAward } from './xp';

/** Context of one finished mission for the record rules. */
export interface RecordContext {
  /** 1-based run mission number of this mission. */
  missionIndex: number;
  nodeId: string;
  result: MissionResult;
  silent: boolean;
  awards: readonly XpAward[];
}

/** Append events and keep at most `maxEvents`: the first one (joined/recruited) stays, oldest others go. */
export function addEvents(record: ServiceRecord, events: readonly RecordEvent[]): ServiceRecord {
  if (events.length === 0) return record;
  let list = [...record.events, ...events];
  const max = RECORD_RULES.maxEvents;
  if (list.length > max) {
    const head = list[0] && (list[0].type === 'joined' || list[0].type === 'recruited') ? [list[0]] : [];
    list = [...head, ...list.slice(list.length - (max - head.length))];
  }
  return { ...record, events: list };
}

export function recordEvent(type: RecordEventType, missionIndex: number, nodeId: string | null, params: RecordEvent['params'] = {}): RecordEvent {
  return { missionIndex, nodeId, type, params };
}

/**
 * Update one soldier's record after a mission (TASK 11f): totals from the report's unit stats, then
 * notable events by the rules in data. `before` is the soldier as they went in; `alive` whether they
 * came back; `after` their state after XP (for the rank they reached).
 */
export function updateRecord(before: SoldierState, after: SoldierState | null, ctx: RecordContext): ServiceRecord {
  const r = before.record;
  const us: Partial<UnitStats> = ctx.result.report?.unitStats[before.id] ?? {};
  const survivor = ctx.result.survivors.find((s) => s.id === before.id);
  const kills = us.kills ?? survivor?.kills ?? 0;
  const damageTaken = us.damageTaken ?? 0;
  const maxHp = us.maxHp ?? before.maxHp;
  const wounded = maxHp > 0 && damageTaken >= RECORD_RULES.woundedDamagePct * maxHp;
  const success = ctx.result.outcome === 'success';
  const award = ctx.awards.find((a) => a.soldierId === before.id);
  const at = (type: RecordEventType, params: RecordEvent['params'] = {}) => recordEvent(type, ctx.missionIndex, ctx.nodeId, params);
  const events: RecordEvent[] = [];
  if (kills > 0 && r.kills === 0) events.push(at('firstKill'));
  if (kills >= RECORD_RULES.killStreak) events.push(at('killStreak', { kills }));
  if (wounded) events.push(at('wounded', { damage: damageTaken }));
  const hpEnd = survivor?.hp ?? 0;
  if (survivor && hpEnd > 0 && hpEnd <= RECORD_RULES.closeCallHpPct * maxHp) events.push(at('closeCall', { hp: hpEnd }));
  if (success && survivor && (us.carried ?? 0) > 0) events.push(at('carriedItem'));
  if (success && survivor && ctx.silent) events.push(at('silentMission'));
  if (award && after && award.rankTo > award.rankFrom) events.push(at('promoted', { rank: award.rankTo }));
  if (!survivor) events.push(at('fell', { by: us.killedBy?.type ?? '', second: us.diedAt ?? 0 }));
  const best = r.bestMission === null || kills > r.bestMission.kills ? (kills > 0 ? { missionIndex: ctx.missionIndex, nodeId: ctx.nodeId, kills } : r.bestMission) : r.bestMission;
  const next: ServiceRecord = {
    ...r,
    missions: r.missions + 1,
    kills: r.kills + kills,
    shots: r.shots + (us.shots ?? 0),
    hits: r.hits + (us.hits ?? 0),
    damageDealt: r.damageDealt + (us.damageDealt ?? 0),
    damageTaken: r.damageTaken + damageTaken,
    timesWounded: r.timesWounded + (wounded ? 1 : 0),
    bestMission: best,
    xpHistory: award ? [...r.xpHistory, { missionIndex: ctx.missionIndex, xp: award.gained.total }] : r.xpHistory,
  };
  return addEvents(next, events);
}
