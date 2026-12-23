import { describe, expect, it } from 'vitest';
import { createBase } from '../src/sim/base/base';
import { bankMissionLoot } from '../src/sim/base/bank';
import { autoFill, squadOptions, startExpedition } from '../src/sim/base/provision';
import { settleRun } from '../src/sim/base/settle';
import { applyRunAction, currentNode } from '../src/sim/run/reducer';
import type { MissionResult, RunState } from '../src/sim/run/types';
import type { BaseState } from '../src/sim/base/types';

function expedition(): { base: BaseState; run: RunState } {
  const base = createBase('bank');
  return startExpedition(base, autoFill(base, squadOptions(base, 'run-b')), 'run-b')!;
}

function toMission(run: RunState): RunState {
  const node = run.map[run.position.layer].find((n) => n.kind === 'mission' || n.kind === 'final')!;
  let r = applyRunAction(run, { type: 'ChooseNode', nodeId: node.id });
  r = applyRunAction(r, { type: 'StartMission' });
  return r;
}

function result(run: RunState, outcome: 'success' | 'failed', stash: MissionResult['stash'] = {}): MissionResult {
  return {
    outcome,
    durationSeconds: 120,
    stats: { shots: 0, hits: 0, kills: 0, damageTaken: 0, roundsSpent: 0 },
    survivors: outcome === 'success' ? run.roster.map((s) => ({ id: s.id, hp: s.hp, ammo: { ...s.ammo }, kills: 0 })) : [],
    itemRecovered: true,
    medkitsLeft: run.pack.resources.medkit,
    stash,
    load: { haulPeakKg: 12, lootRefusedKg: 3, encumbrance: { light: 0.5, normal: 0.5, heavy: 0, overloaded: 0 } },
  };
}

describe('banking, retreat and settlement (TASK 13f)', () => {
  it('a successful mission banks materials once; they survive a later loss', () => {
    let { base, run } = expedition();
    run = toMission(run);
    run = applyRunAction(run, { type: 'CompleteMission', result: result(run, 'success', { scrap: 6, intel: 1, 'ammo.rifle': 2 }) });
    expect(run.toBank).toEqual({ scrap: 6, intel: 1 });
    expect(run.pack.resources.scrap).toBe(0);
    const scrap = base.stock.scrap;
    const b = bankMissionLoot(base, run)!;
    expect(b.base.stock.scrap).toBe(scrap + 6);
    expect(bankMissionLoot(b.base, b.run)).toBeNull(); // once only
    base = b.base;
    run = b.run;
    expect(run.log.some((e) => e.type === 'banking')).toBe(true);
    const mission = run.log.find((e) => e.type === 'mission');
    expect(mission && mission.type === 'mission' && mission.haulPeakKg).toBe(12);
    // Next mission fails: the squad is lost, the banked scrap stays.
    run = applyRunAction(run, { type: 'Continue' });
    run = toMission(run);
    run = applyRunAction(run, { type: 'CompleteMission', result: result(run, 'failed') });
    expect(run.phase).toBe('lost');
    const s = settleRun(base, run)!;
    expect(s.summary.outcome).toBe('lost');
    expect(s.base.stock.scrap).toBe(scrap + 6);
    expect(s.summary.banked.scrap).toBe(6);
    expect(s.summary.lost['ammo.rifle'] ?? 0).toBeGreaterThan(0);
    expect(s.base.expansionPoints).toBe(0);
    expect(settleRun(s.base, s.run)).toBeNull(); // idempotent
    expect(s.run.log.at(-1)?.type).toBe('settlement');
  });

  it('a failed mission banks nothing', () => {
    let { run } = expedition();
    run = toMission(run);
    run = applyRunAction(run, { type: 'CompleteMission', result: result(run, 'failed', { scrap: 9 }) });
    expect(run.toBank ?? {}).toEqual({});
  });

  it('retreat: only from the map, everything carried returns, no EP', () => {
    const { base, run } = expedition();
    const r = applyRunAction(run, { type: 'Retreat' });
    expect(r.phase).toBe('lost');
    expect(r.retreated).toBe(true);
    expect(r.log.some((e) => e.type === 'retreat')).toBe(true);
    const s = settleRun(base, r)!;
    expect(s.summary.outcome).toBe('retreated');
    expect(s.summary.epEarned).toBe(0);
    expect(s.base.stock.medkit).toBe(base.stock.medkit + 2);
    expect(s.base.stats.runsRetreated).toBe(1);
    const briefing = applyRunAction(run, { type: 'ChooseNode', nodeId: run.map[0][0].id });
    expect(applyRunAction(briefing, { type: 'Retreat' })).toBe(briefing);
  });

  it('a won run returns gear and supplies, earns 1 EP and banks the final mission', () => {
    let { base, run } = expedition();
    run = applyRunAction(run, { type: 'DevSkipToFinal' });
    run = toMission(run);
    expect(currentNode(run)?.kind).toBe('final');
    run = applyRunAction(run, { type: 'CompleteMission', result: result(run, 'success', { parts: 3 }) });
    expect(run.phase).toBe('won');
    const parts = base.stock.parts;
    const s = settleRun(base, run)!;
    expect(s.summary.outcome).toBe('won');
    expect(s.summary.epEarned).toBe(1);
    expect(s.base.expansionPoints).toBe(1);
    expect(s.base.stock.parts).toBe(parts + 3);
    expect(s.summary.returned.medkit).toBe(2);
    base = s.base;
    expect(base.stats.runsWon).toBe(1);
  });

  it('the expedition start is logged', () => {
    const { run } = expedition();
    const e = run.log[0];
    expect(e.type).toBe('provisioning');
    expect(e.type === 'provisioning' && e.squad).toBe(4);
  });
});
