import { describe, expect, it } from 'vitest';
import { REPORT } from '../src/data/report';
import { DISTRICT_MISSION } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { moveTo, setFireMode } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { extractMissionResult } from '../src/sim/run/result';
import { createWorld, snapshot } from '../src/sim/world';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

/** A loud district mission: everyone walks to the map centre with free fire. */
function loudMission(seed: number, seconds: number) {
  const ctl = new SimController(createWorld(seed, DISTRICT_MISSION, STARTING_SQUAD), SIM_CONFIG);
  const w = ctl.world;
  ctl.issue(setFireMode(w.units.map((u) => u.id), 'free'));
  ctl.issue(moveTo(w.units.map((u) => u.id), { x: Math.floor(w.map.width / 2), y: Math.floor(w.map.height / 2) }));
  runTicks(ctl, seconds * SIM_CONFIG.ticksPerSecond);
  return w;
}

describe('mission report', () => {
  const w = loudMission(3, 90);
  const per = Object.values(w.report.unitStats);
  const sum = (k: 'shots' | 'hits' | 'kills' | 'roundsSpent' | 'damageTaken') => per.reduce((s, u) => s + u[k], 0);

  it('aggregates equal the sums of per-unit values', () => {
    expect(sum('shots')).toBeGreaterThan(0);
    expect(sum('shots')).toBe(w.stats.shotsFired);
    expect(sum('hits')).toBe(w.stats.hits);
    expect(sum('kills')).toBe(w.stats.kills);
    expect(sum('roundsSpent')).toBe(w.stats.roundsSpent);
    expect(sum('damageTaken')).toBe(w.stats.damageTaken);
    expect(w.report.killLog.length).toBe(w.stats.kills);
    expect(w.report.history.reduce((s, h) => s + h.shots, 0)).toBeLessThanOrEqual(w.stats.shotsFired);
  });

  it('samples history and positions once per second', () => {
    expect(w.report.history.length).toBe(90);
    expect(w.report.history[0].t).toBe(1);
    expect(w.report.trace.filter((p) => p.id === w.units[0].id).length).toBeLessThanOrEqual(90);
    expect(per.every((u) => u.distanceMoved > 0)).toBe(true);
  });

  it('records milestones: first shot before any noise burst', () => {
    const kinds = w.report.timeline.map((e) => e.kind);
    expect(kinds).toContain('FirstShot');
    expect(kinds.filter((k) => k === 'FirstShot').length).toBe(1);
    expect(w.report.timeline.length).toBeLessThanOrEqual(REPORT.timelineCap);
  });

  it('history is bounded', () => {
    const long = testWorld(['....'], [makeSoldier(1, { x: 0.5, y: 0.5 }, { ammo: 0, reloadLeft: 1e9 })]);
    runTicks(testController(long), (REPORT.historyCap + 30) * SIM_CONFIG.ticksPerSecond);
    expect(long.report.history.length).toBe(REPORT.historyCap);
    expect(long.report.trace.length).toBe(REPORT.traceCapPerUnit);
  });

  it('is deterministic (same seed + commands = same report)', () => {
    expect(JSON.stringify(loudMission(3, 90).report)).toBe(JSON.stringify(w.report));
    expect(snapshot(loudMission(5, 30))).toBe(snapshot(loudMission(5, 30)));
  });

  it('records the casualty and who killed them', () => {
    const world = testWorld(['.....'], [makeSoldier(1, { x: 0.5, y: 0.5 }, { ammo: 0, reloadLeft: 1e9, hp: 5 })], [
      makeZombie(7, { x: 1.3, y: 0.5 }, { targetId: 1 }),
    ]);
    runTicks(testController(world), 40);
    const s = world.report.unitStats[1];
    expect(s.diedAt).not.toBeNull();
    expect(s.killedBy).toEqual({ type: 'walker', id: 7 });
    expect(s.damageByType.walker).toBe(5);
    expect(world.report.timeline.some((e) => e.kind === 'Casualty' && e.unitId === 1)).toBe(true);
    expect(world.report.timeline.some((e) => e.kind === 'SquadLost')).toBe(true);
  });

  it('travels in the mission result without the sim bookkeeping fields', () => {
    const r = extractMissionResult(w).report;
    expect(r?.history.length).toBe(90);
    expect(r && 'lastPos' in r).toBe(false);
  });
});
