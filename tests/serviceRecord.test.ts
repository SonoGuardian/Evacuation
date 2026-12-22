import { describe, expect, it } from 'vitest';
import { RECORD_RULES } from '../src/data/recordEvents';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { emptyRecord } from '../src/sim/run/record';
import { addEvents, recordEvent } from '../src/sim/run/serviceRecord';
import type { MissionResult, RunState } from '../src/sim/run/types';
import type { PublicReport, UnitStats } from '../src/sim/report';

const us = (over: Partial<UnitStats> = {}): UnitStats => ({
  shots: 10, hits: 6, kills: 0, damageDealt: 120, damageTaken: 0, roundsSpent: 10, distanceMoved: 30, timeAlive: 90,
  diedAt: null, killedBy: null, damageByType: {}, hpAtStart: 100, hpAtEnd: 100, maxHp: 100, searched: 0, carried: 0, ...over,
});

function mission(run: RunState, stats: (id: number, i: number) => Partial<UnitStats>, shots = 30): RunState {
  let r: RunState = { ...run, phase: 'briefing', position: { layer: run.position.layer, nodeId: run.map[run.position.layer][0].id } };
  r = applyRunAction(r, { type: 'StartMission' });
  const unitStats: Record<number, UnitStats> = {};
  r.roster.forEach((s, i) => (unitStats[s.id] = us({ maxHp: s.maxHp, ...stats(s.id, i) })));
  const result: MissionResult = {
    outcome: 'success', durationSeconds: 100, stats: { shots, hits: 10, kills: 5, damageTaken: 0, roundsSpent: shots },
    survivors: r.roster.filter((s) => unitStats[s.id].diedAt === null).map((s) => ({ id: s.id, hp: unitStats[s.id].hpAtEnd, ammo: s.ammo, kills: unitStats[s.id].kills })),
    itemRecovered: true, medkitsLeft: null, report: { unitStats } as unknown as PublicReport,
  };
  return applyRunAction(r, { type: 'CompleteMission', result });
}

describe('service record (TASK 11f)', () => {
  it('adds career totals and notable events from the report', () => {
    const run = mission(createRun('rec'), (_id, i) =>
      i === 0 ? { kills: 13, carried: 1 } : i === 1 ? { damageTaken: 50, hpAtEnd: 8 } : i === 2 ? { kills: 1, diedAt: 70, killedBy: { type: 'runner', id: 3 } } : {},
    );
    const [a, b] = run.roster;
    expect(a.record).toMatchObject({ missions: 1, kills: 13, shots: 10, hits: 6, damageDealt: 120, bestMission: { missionIndex: 1, kills: 13 } });
    expect(a.record.events.map((e) => e.type)).toEqual(['joined', 'firstKill', 'killStreak', 'carriedItem', 'promoted']);
    expect(b.record.timesWounded).toBe(1);
    expect(b.record.events.map((e) => e.type)).toEqual(['joined', 'wounded', 'closeCall']);
    const fell = run.fallen[0].soldier.record;
    expect(fell.events.at(-1)).toMatchObject({ type: 'fell', missionIndex: 1, params: { by: 'runner', second: 70 } });
    expect(fell.missions).toBe(1);
    expect(a.record.xpHistory).toEqual([{ missionIndex: 1, xp: run.lastResult!.xp!.find((x) => x.soldierId === a.id)!.gained.total }]);
  });

  it('marks silent missions and keeps the record deterministic', () => {
    const play = () => mission(createRun('rec-silent'), () => ({ shots: 0, hits: 0 }), 0);
    const run = play();
    expect(run.roster[0].record.events.map((e) => e.type)).toContain('silentMission');
    expect(JSON.stringify(play())).toBe(JSON.stringify(run));
  });

  it('caps events and keeps the first one', () => {
    let r = addEvents(emptyRecord(), [recordEvent('joined', 0, null)]);
    for (let i = 1; i <= 40; i++) r = addEvents(r, [recordEvent('wounded', i, `n${i}`)]);
    expect(r.events).toHaveLength(RECORD_RULES.maxEvents);
    expect(r.events[0].type).toBe('joined');
    expect(r.events.at(-1)!.missionIndex).toBe(40);
  });

  it('recruits get a recruited line', () => {
    const run = createRun('rec-recruit');
    const next = applyRunAction({ ...run, position: { layer: 1, nodeId: null } }, { type: 'ChooseNode', nodeId: run.map[1].find((n) => n.kind === 'cache')!.id });
    const after = applyRunAction(next, { type: 'CachePick', option: 'survivor' });
    expect(after.roster.at(-1)!.record.events.map((e) => e.type)).toEqual(['recruited']);
  });
});
