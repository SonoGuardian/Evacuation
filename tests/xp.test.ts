import { describe, expect, it } from 'vitest';
import { MAX_RANK, RANKS } from '../src/data/ranks';
import { XP } from '../src/data/xp';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import type { MissionResult, RunState } from '../src/sim/run/types';
import { gainXp, missionXp } from '../src/sim/run/xp';
import type { PublicReport, UnitStats } from '../src/sim/report';

const us = (over: Partial<UnitStats> = {}): UnitStats => ({
  shots: 0, hits: 0, kills: 0, damageDealt: 0, damageTaken: 0, roundsSpent: 0, distanceMoved: 0, timeAlive: 60,
  diedAt: null, killedBy: null, damageByType: {}, hpAtStart: 100, hpAtEnd: 100, maxHp: 100, searched: 0, carried: 0, ...over,
});

function fixture(stats: Record<number, UnitStats>, over: Partial<MissionResult> = {}): MissionResult {
  const report = { unitStats: stats } as unknown as PublicReport;
  return {
    outcome: 'success', durationSeconds: 120, stats: { shots: 10, hits: 5, kills: 5, damageTaken: 0, roundsSpent: 10 },
    survivors: Object.keys(stats).filter((id) => stats[+id].diedAt === null).map((id) => ({ id: +id, hp: 80, ammo: { loaded: 10, spare: 1 }, kills: stats[+id].kills })),
    itemRecovered: false, medkitsLeft: null, report, ...over,
  };
}

describe('XP and promotion (TASK 11d)', () => {
  it('computes mission XP from the report', () => {
    const r = fixture({ 1: us({ kills: 4, searched: 3, carried: 1 }) });
    const xp = missionXp(r, 3, 1, false)!;
    expect(xp).toMatchObject({ kills: 4 * XP.kill * XP.killTierFactor[2], survived: XP.survived, objective: XP.objective, silent: 0, searched: 1.5, carried: XP.carried });
    expect(xp.total).toBe(Math.round(5 + 6 + 4 + 1.5 + 3));
    expect(missionXp(r, 3, 1, true)!.silent).toBe(XP.silent);
  });

  it('caps search XP and pays no objective XP on failure', () => {
    const r = fixture({ 1: us({ searched: 20, carried: 1 }) }, { outcome: 'failed' });
    const xp = missionXp(r, 1, 1, true)!;
    expect(xp.searched).toBe(XP.searchedCap);
    expect(xp.objective + xp.silent + xp.carried).toBe(0);
  });

  it('gives the dead nothing', () => {
    const r = fixture({ 1: us({ kills: 9, diedAt: 40 }), 2: us() });
    expect(missionXp(r, 1, 1, false)).toBeNull();
  });

  it('promotes, chains ranks and stops at max rank', () => {
    const s = createRun('xp').roster[0];
    const one = gainXp(s, RANKS[0].xpToNext!);
    expect(one).toMatchObject({ rank: 1, xp: 0 });
    expect(one.maxHp).toBeGreaterThan(s.maxHp);
    const chain = gainXp(s, RANKS[0].xpToNext! + RANKS[1].xpToNext! + 5);
    expect(chain).toMatchObject({ rank: 2, xp: 5 });
    const top = gainXp(s, 10_000);
    expect(top).toMatchObject({ rank: MAX_RANK, xp: 0 });
    expect(gainXp(top, 50)).toBe(top);
  });

  it('CompleteMission applies XP, logs promotions and is deterministic', () => {
    const play = () => {
      let run: RunState = createRun('xp-run');
      run = { ...run, phase: 'briefing', position: { layer: 0, nodeId: run.map[0][0].id } };
      run = applyRunAction(run, { type: 'StartMission' });
      const [a, b] = run.roster;
      const stats: Record<number, UnitStats> = {};
      for (const s of run.roster) stats[s.id] = us({ kills: s.id === a.id ? 16 : 0, diedAt: s.id === b.id ? 30 : null });
      return applyRunAction(run, { type: 'CompleteMission', result: fixture(stats) });
    };
    const done = play();
    const first = done.roster[0];
    expect(first.rank).toBe(1);
    expect(done.lastResult?.xp?.find((x) => x.soldierId === first.id)).toMatchObject({ rankFrom: 0, rankTo: 1 });
    expect(done.log.some((e) => e.type === 'xp' && e.rankTo === 1)).toBe(true);
    const fallen = done.fallen[0].soldier;
    expect(fallen.xp).toBe(0);
    expect(JSON.stringify(play())).toBe(JSON.stringify(done));
  });
});

describe('XP view-models (TASK 11d)', () => {
  it('shows the breakdown and the promotion with new bonuses', async () => {
    const { xpRow, promotionBonuses } = await import('../src/ui/viewmodels/xpVM');
    const gained = { kills: 2, survived: 6, objective: 4, silent: 0, searched: 1, carried: 3, total: 16 };
    const vm = xpRow({ soldierId: 1, gained, rankFrom: 0, rankTo: 1 })!;
    expect(vm.total).toBe('+16 XP');
    expect(vm.breakdown).toEqual(['Kills +2', 'Survived +6', 'Objective +4', 'Searched +1', 'Carried the objective +3']);
    expect(vm.promotion).toBe('Promoted: Rank 0 → Rank 1');
    expect(vm.promotionShort).toBe('→ Rank 1');
    expect(vm.bonuses).toBe('+3% HP, +2% accuracy');
    expect(promotionBonuses(1, 3)).toBe('+6% HP, +4% accuracy, second utility slot, armor slot');
    expect(xpRow({ soldierId: 1, gained, rankFrom: 2, rankTo: 2 })!.promotion).toBeNull();
    expect(xpRow(undefined)).toBeNull();
  });
});
