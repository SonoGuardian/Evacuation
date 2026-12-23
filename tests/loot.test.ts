import { describe, expect, it } from 'vitest';
import { CONTAINERS } from '../src/data/containers';
import { DISTRICT_MISSION, FIRST_MISSION } from '../src/data/missions';
import { RESOURCE_IDS, emptyResources } from '../src/data/resources';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { getWeapon } from '../src/data/weapons';
import { moveTo } from '../src/sim/commands';
import type { Container } from '../src/sim/containers';
import { applyDamage } from '../src/sim/combat';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import type { MissionResult } from '../src/sim/run/types';
import { createWorld } from '../src/sim/world';
import { shownResources } from '../src/ui/viewmodels/runVM';
import { makeSoldier, runTicks, testController, testWorld } from './helpers';

const TPS = SIM_CONFIG.ticksPerSecond;

function crate(over: Partial<Container> = {}): Container {
  return { id: 0, x: 3, y: 0, kind: 'crate', table: 'warehouse', buildingId: -1, state: 'closed', contents: {}, intel: false, item: null, ...over };
}

function searchWorld(contents: Container['contents'], spare = 0) {
  const u = makeSoldier(1, { x: 2.5, y: 0.5 }, { spareMags: spare });
  const w = testWorld(['........'], [u]);
  w.containers = [crate({ contents })];
  const ctl = testController(w);
  ctl.issue({ type: 'Search', unitIds: [1], unitId: 1, containerId: 0 });
  return { w, u, ctl };
}

const seconds = CONTAINERS.crate.searchSeconds;

describe('containers', () => {
  it('roll the same contents for the same seed', () => {
    const a = createWorld(7, DISTRICT_MISSION, STARTING_SQUAD).containers;
    const b = createWorld(7, DISTRICT_MISSION, STARTING_SQUAD).containers;
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(8);
    expect(a.some((c) => c.buildingId < 0)).toBe(true); // outdoor trunks / dumpsters
    expect(a.some((c) => Object.keys(c.contents).length > 0)).toBe(true);
  });

  it('only hold ammo for weapons the squad carries', () => {
    const squad = STARTING_SQUAD.filter((s) => s.roleId === 'assault');
    for (const seed of [1, 2, 3]) {
      for (const c of createWorld(seed, FIRST_MISSION, squad).containers) {
        expect(c.contents['ammo.dmr'] ?? 0).toBe(0);
        expect(c.contents['ammo.pdw'] ?? 0).toBe(0);
      }
    }
  });
});

describe('search', () => {
  it('takes searchSeconds, then marks the container searched', () => {
    const { w, ctl } = searchWorld({ medkit: 1 });
    runTicks(ctl, seconds * TPS - 2);
    expect(w.containers[0].state).toBe('closed');
    runTicks(ctl, 3);
    expect(w.containers[0].state).toBe('searched');
    expect(w.stash.medkit).toBe(1);
    expect(w.stats.containersSearched).toBe(1);
    expect(w.events.some((e) => e.type === 'Looted' && e.containerId === 0)).toBe(true);
  });

  it('walks next to a far container first', () => {
    const u = makeSoldier(1, { x: 0.5, y: 0.5 });
    const w = testWorld(['........'], [u]);
    w.containers = [crate({ x: 7, contents: { medkit: 1 } })];
    const ctl = testController(w);
    ctl.issue({ type: 'Search', unitIds: [1], unitId: 1, containerId: 0 });
    runTicks(ctl, 10 * TPS);
    expect(w.containers[0].state).toBe('searched');
    expect(u.pos.x).toBeGreaterThan(5.5);
  });

  it('a hit interrupts and the timer starts over', () => {
    const { w, u, ctl } = searchWorld({ medkit: 1 });
    runTicks(ctl, (seconds - 1) * TPS);
    applyDamage(w, u, 5);
    runTicks(ctl, 2 * TPS);
    expect(u.search).toBeNull();
    expect(w.containers[0].state).toBe('closed');
    ctl.issue({ type: 'Search', unitIds: [1], unitId: 1, containerId: 0 });
    runTicks(ctl, (seconds - 1) * TPS);
    expect(w.containers[0].state).toBe('closed');
    runTicks(ctl, TPS + 2);
    expect(w.containers[0].state).toBe('searched');
  });

  it('a new order interrupts', () => {
    const { w, u, ctl } = searchWorld({ medkit: 1 });
    runTicks(ctl, TPS);
    ctl.issue(moveTo([1], { x: 0, y: 0 }));
    runTicks(ctl, seconds * TPS);
    expect(u.search).toBeNull();
    expect(w.containers[0].state).toBe('closed');
  });

  it('is silent and works only once', () => {
    const { w, u, ctl } = searchWorld({ medkit: 1 });
    runTicks(ctl, (seconds + 1) * TPS);
    expect(w.noises).toEqual([]);
    ctl.issue({ type: 'Search', unitIds: [1], unitId: 1, containerId: 0 });
    runTicks(ctl, 2);
    expect(u.search).toBeNull();
    expect(w.stash.medkit).toBe(1);
  });

  it("own ammo fills spare magazines up to the cap; the overflow and other ammo go to the stash", () => {
    const cap = getWeapon('rifle').spareMagazines;
    const { w, u, ctl } = searchWorld({ 'ammo.rifle': 3, 'ammo.dmr': 1 }, cap - 1);
    runTicks(ctl, (seconds + 1) * TPS);
    expect(u.spareMags).toBe(cap);
    expect(w.stash['ammo.rifle']).toBe(2);
    expect(w.stash['ammo.dmr']).toBe(1);
    expect(w.found['ammo.rifle']).toBe(3);
  });

  it('field medkits draw on the stash once the brought ones are gone', () => {
    const medic = makeSoldier(1, { x: 0.5, y: 0.5 }, { roleId: 'medic' });
    const hurt = makeSoldier(2, { x: 1.5, y: 0.5 }, { hp: 20 });
    const w = testWorld(['....'], [medic, hurt]);
    w.medkits = 0;
    w.stash.medkit = 1;
    const ctl = testController(w);
    ctl.issue({ type: 'UseMedkit', unitIds: [1], medicId: 1, targetId: 2 });
    runTicks(ctl, 5 * TPS);
    expect(hurt.hp).toBeGreaterThan(20);
    expect(w.stash.medkit).toBe(0);
  });
});

describe('stash and the run reserve', () => {
  const result = (outcome: 'success' | 'failed'): MissionResult => ({
    outcome,
    durationSeconds: 60,
    stats: { shots: 10, hits: 5, kills: 2, damageTaken: 0, roundsSpent: 10 },
    survivors: [1, 2, 3, 4].map((id) => ({ id, hp: 100, ammo: { loaded: 30, spare: 3 }, kills: 0 })),
    itemRecovered: false,
    medkitsLeft: null,
    stash: { medkit: 2, 'ammo.pdw': 1 },
  });
  const started = () => applyRunAction(applyRunAction(createRun('stash'), { type: 'ChooseNode', nodeId: 'L0N0' }), { type: 'StartMission' });

  it('is added on success', () => {
    const run = started();
    const after = applyRunAction(run, { type: 'CompleteMission', result: result('success') });
    const reward = after.lastResult?.reward;
    const rewardKits = reward?.kind === 'medkits' ? reward.amount : 0;
    expect(after.pack.resources.medkit - run.pack.resources.medkit).toBe(2 + rewardKits);
    expect(after.pack.resources['ammo.pdw'] - run.pack.resources['ammo.pdw']).toBeGreaterThanOrEqual(1);
  });

  it('is lost on failure', () => {
    const run = started();
    const after = applyRunAction(run, { type: 'CompleteMission', result: result('failed') });
    expect(after.pack.resources.medkit).toBe(run.pack.resources.medkit);
    expect(after.pack.resources['ammo.pdw']).toBe(run.pack.resources['ammo.pdw']);
  });
});

describe('resource registry', () => {
  it('drives the reserve and the UI resource list', () => {
    const run = createRun('reg');
    expect(Object.keys(run.pack.resources).sort()).toEqual([...RESOURCE_IDS].sort());
    expect(Object.keys(emptyResources()).sort()).toEqual([...RESOURCE_IDS].sort());
    const shown = shownResources(run).map((r) => r.id);
    expect(shown).toEqual(RESOURCE_IDS.filter((id) => shown.includes(id))); // registry order
    expect(shown).toContain('medkit');
    // A class nobody carries is listed only while it is held.
    const noMedic = { ...run, roster: run.roster.filter((s) => s.role !== 'medic'), pack: { ...run.pack, resources: { ...run.pack.resources, 'ammo.pdw': 0 } } };
    expect(shownResources(noMedic).map((r) => r.id)).not.toContain('ammo.pdw');
    expect(shownResources({ ...noMedic, pack: { ...noMedic.pack, resources: { ...noMedic.pack.resources, 'ammo.pdw': 1 } } }).map((r) => r.id)).toContain('ammo.pdw');
  });
});
