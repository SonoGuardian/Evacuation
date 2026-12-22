import { MAX_RANK, rankDef } from '../../data/ranks';
import { XP, XP_SOURCES, type XpSource } from '../../data/xp';
import { refreshMaxHp } from './roster';
import type { MissionResult, SoldierState } from './types';

export type XpBreakdown = Record<XpSource, number> & { total: number };

/** XP gained by one soldier and the promotion it caused (for the end screen and the log). */
export interface XpAward {
  soldierId: number;
  gained: XpBreakdown;
  rankFrom: number;
  rankTo: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Mission XP for one soldier (TASK 11d). Dead soldiers get nothing (null). Uses the report's unit
 * stats when present, else the survivor kill count (older results).
 */
export function missionXp(result: MissionResult, tier: number, soldierId: number, silent: boolean): XpBreakdown | null {
  const alive = result.survivors.find((s) => s.id === soldierId);
  if (!alive) return null;
  const us = result.report?.unitStats[soldierId];
  const factor = XP.killTierFactor[Math.max(0, Math.min(XP.killTierFactor.length - 1, tier - 1))];
  const success = result.outcome === 'success';
  const parts: Record<XpSource, number> = {
    kills: round1((us?.kills ?? alive.kills) * XP.kill * factor),
    survived: XP.survived,
    objective: success ? XP.objective : 0,
    silent: success && silent ? XP.silent : 0,
    searched: Math.min(XP.searchedCap, (us?.searched ?? 0) * XP.searched),
    carried: success ? (us?.carried ?? 0) * XP.carried : 0,
  };
  const total = Math.round(XP_SOURCES.reduce((s, k) => s + parts[k], 0));
  return { ...parts, total };
}

/** Add XP and promote, possibly several ranks; a soldier at max rank stops gaining. */
export function gainXp(s: SoldierState, amount: number): SoldierState {
  if (s.rank >= MAX_RANK || amount <= 0) return s;
  let rank = s.rank;
  let xp = s.xp + amount;
  for (let need = rankDef(rank).xpToNext; need !== null && xp >= need; need = rankDef(rank).xpToNext) {
    xp -= need;
    rank++;
  }
  if (rank >= MAX_RANK) xp = 0;
  return rank === s.rank ? { ...s, xp } : refreshMaxHp({ ...s, rank, xp });
}

/** Apply mission XP to every survivor in the roster; returns the roster and the awards. */
export function awardMissionXp(roster: readonly SoldierState[], result: MissionResult, tier: number, silent: boolean): { roster: SoldierState[]; awards: XpAward[] } {
  const awards: XpAward[] = [];
  const out = roster.map((s) => {
    const gained = missionXp(result, tier, s.id, silent);
    if (!gained) return s;
    const next = gainXp(s, gained.total);
    awards.push({ soldierId: s.id, gained, rankFrom: s.rank, rankTo: next.rank });
    return next;
  });
  return { roster: out, awards };
}

/** Progress inside the current rank, 0..1 (1 at max rank). */
export function xpProgress(s: Pick<SoldierState, 'rank' | 'xp'>): number {
  const need = rankDef(s.rank).xpToNext;
  return need === null ? 1 : Math.max(0, Math.min(1, s.xp / need));
}
