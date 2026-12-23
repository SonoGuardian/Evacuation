import { baselineAttributes } from '../src/data/attributes';
import { addResources, emptyResources, totalAmmo, type Resources } from '../src/data/resources';
import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { RUN } from '../src/data/run';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { getWeapon } from '../src/data/weapons';
import { moveTo } from '../src/sim/commands';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { extractMissionResult } from '../src/sim/run/result';
import { startingRoster, topUpAmmo } from '../src/sim/run/roster';
import type { SoldierState } from '../src/sim/run/types';
import { createWorld, snapshot } from '../src/sim/world';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

describe('mission <-> run bridge', () => {
  it('the default roster gives the same mission as the old createWorld', () => {
    const run = (roster?: SoldierState[]) => {
      const w = createWorld(17, FIRST_MISSION, STARTING_SQUAD, roster ? { roster } : {});
      const ctl = testController(w);
      ctl.issue(moveTo([1, 2, 3, 4], { x: 20, y: 10 }));
      runTicks(ctl, 400);
      const snap = JSON.parse(snapshot(w));
      for (const u of snap.units) delete u.soldierId; // names differ ('hale' vs '1'), state must not
      return JSON.stringify(snap);
    };
    // Default soldiers (all attributes 5, no traits, rank 0, no gear) play exactly like the old squad.
    expect(run(startingRoster().map((s) => ({ ...s, attributes: baselineAttributes(), traits: [] })))).toBe(run());
  });

  it('spawns roster soldiers with their id, role, hp and ammo', () => {
    const roster = startingRoster().slice(2);
    roster[0] = { ...roster[0], id: 9, hp: 33, ammo: { loaded: 4, spare: 1 } };
    const w = createWorld(1, FIRST_MISSION, STARTING_SQUAD, { roster });
    expect(w.units.map((u) => [u.id, u.roleId, u.hp, u.ammo, u.spareMags])).toEqual([
      [9, 'marksman', 33, 4, 1],
      [4, 'medic', 90, 25, 3],
    ]);
    expect(w.zombies.every((z) => z.id > 9)).toBe(true);
  });

  it('extracts survivors, kills and stats from a scripted mission', () => {
    const world = testWorld(['........'], [
      makeSoldier(1, c(0, 0), { fireMode: 'hold' }),
      makeSoldier(2, c(6, 0), { hp: 5, ammo: 0, spareMags: 0 }),
    ], [makeZombie(5, c(7, 0), { hp: 1, spotted: true, targetId: 2 })]);
    const ctl = testController(world);
    runTicks(ctl, 40);
    world.units[0].fireMode = 'free';
    runTicks(ctl, 60);
    const r = extractMissionResult(world);
    expect(r.survivors.map((s) => s.id)).not.toContain(2);
    expect(r.stats.damageTaken).toBeGreaterThan(0);
    expect(r.stats.kills).toBe(1);
    expect(r.survivors[0].kills).toBe(1);
    expect(r.stats.roundsSpent).toBe(r.stats.shots);
  });

  it('merges survivors, moves the dead to fallen (their ammo is gone) and heals survivors', () => {
    let run = createRun('merge');
    run = applyRunAction(applyRunAction(run, { type: 'ChooseNode', nodeId: 'L0N0' }), { type: 'StartMission' });
    const reserveBefore = { ...run.pack.resources };
    run = applyRunAction(run, {
      type: 'CompleteMission',
      result: {
        outcome: 'success',
        durationSeconds: 90,
        stats: { shots: 30, hits: 10, kills: 4, damageTaken: 60, roundsSpent: 30 },
        survivors: [1, 2, 3].map((id) => ({ id, hp: 50, ammo: { loaded: 10, spare: 2 }, kills: 2 })),
        itemRecovered: false,
        medkitsLeft: null,
      },
    });
    expect(run.roster.map((s) => s.id).slice(0, 3)).toEqual([1, 2, 3]); // + a rescued survivor if that was the reward
    expect(run.fallen.map((f) => [f.soldier.id, f.nodeId])).toEqual([[4, 'L0N0']]);
    expect(run.roster[0]).toMatchObject({ hp: 50 + Math.round(run.roster[0].maxHp * RUN.postMissionHealPct), kills: 2, missions: 1 });
    // Ammo reward (if any) is the only reserve change; the dead medic's magazines did not come back.
    const reward = run.lastResult?.reward;
    const added = reward?.kind === 'ammo' ? reward.amount : 0;
    expect(totalAmmo(run.pack.resources) - totalAmmo(reserveBefore)).toBe(added);
  });
});

describe('ammo top-up', () => {
  const rifle = getWeapon('rifle');
  const dry = (id: number, spare = 0): SoldierState => ({ ...startingRoster()[0], id, ammo: { loaded: 0, spare } });

  it('hands out magazines round-robin in roster order', () => {
    const { roster, reserve: mags } = topUpAmmo([dry(1), dry(2)], res({ 'ammo.rifle': 3 }));
    expect(roster.map((s) => s.ammo)).toEqual([
      { loaded: rifle.magazine, spare: 1 },
      { loaded: rifle.magazine, spare: 0 },
    ]);
    expect(mags['ammo.rifle']).toBe(0);
  });

  it('respects the cap and keeps the rest in reserve', () => {
    const { roster, reserve: mags } = topUpAmmo([dry(1, rifle.spareMagazines - 1)], res({ 'ammo.rifle': 10 }));
    expect(roster[0].ammo).toEqual({ loaded: rifle.magazine, spare: rifle.spareMagazines });
    expect(mags['ammo.rifle']).toBe(8);
  });

  it('never creates ammo (total magazines conserved) and only uses the matching class', () => {
    const before = [dry(1), dry(2, 1), { ...startingRoster()[2], ammo: { loaded: 0, spare: 0 } }];
    const reserve = res({ 'ammo.rifle': 2, 'ammo.pdw': 5 });
    const { roster, reserve: mags } = topUpAmmo(before, reserve);
    const count = (r: SoldierState[]) => r.reduce((a, s) => a + s.ammo.spare + (s.ammo.loaded > 0 ? 1 : 0), 0);
    expect(count(roster) + totalAmmo(mags)).toBe(count(before) + 7);
    expect(roster[2].ammo).toEqual({ loaded: 0, spare: 0 }); // marksman: no dmr mags in reserve
    expect(mags['ammo.pdw']).toBe(5);
  });
});

function res(r: Partial<Resources>): Resources {
  return addResources(emptyResources(), r);
}
