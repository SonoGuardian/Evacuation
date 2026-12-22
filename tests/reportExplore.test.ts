import { describe, expect, it } from 'vitest';
import { CONTAINERS } from '../src/data/containers';
import { DISTRICT_MISSION } from '../src/data/missions';
import { SIM_CONFIG } from '../src/data/sim';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { moveTo } from '../src/sim/commands';
import type { Container } from '../src/sim/containers';
import { createExploreReport } from '../src/sim/reportExplore';
import { createWorld } from '../src/sim/world';
import { computeMetrics } from '../src/ui/viewmodels/metrics';
import { buildMissionEnd } from '../src/ui/viewmodels/missionReport';
import type { MissionEndInput } from '../src/ui/viewmodels/missionInput';
import { makeSoldier, runTicks, testController, testWorld } from './helpers';

const TPS = SIM_CONFIG.ticksPerSecond;

function crate(over: Partial<Container> = {}): Container {
  return { id: 0, x: 3, y: 0, kind: 'trunk', table: 'outdoor', buildingId: -1, state: 'closed', contents: {}, intel: false, item: null, ...over };
}

describe('exploration report', () => {
  it('counts loot by resource and by container kind, with a timeline marker', () => {
    const u = makeSoldier(1, { x: 2.5, y: 0.5 });
    const w = testWorld(['........'], [u]);
    w.containers = [crate({ contents: { 'ammo.rifle': 2, medkit: 1 } })];
    w.report.explore = createExploreReport(0, 1);
    const ctl = testController(w);
    ctl.issue({ type: 'Search', unitIds: [1], unitId: 1, containerId: 0 });
    runTicks(ctl, CONTAINERS.trunk.searchSeconds * TPS + 2);
    const e = w.report.explore;
    expect(e.containersSearched).toBe(1);
    expect(e.lootByResource).toEqual({ 'ammo.rifle': 2, medkit: 1 });
    expect(e.lootBySource).toEqual({ trunk: 3 });
    expect(w.report.timeline.some((x) => x.kind === 'Loot' && x.value === 3)).toBe(true);
  });

  it('records buildings, doors, explored share and phase time on a real map', () => {
    const w = createWorld(5, DISTRICT_MISSION, STARTING_SQUAD);
    for (const z of w.zombies) z.hp = 0;
    const e = w.report.explore;
    expect(e.buildingsTotal).toBe(w.map.buildings.length);
    expect(e.containersTotal).toBe(w.containers.length);
    const ctl = testController(w);
    // Walk into the building nearest to the spawn.
    const b = [...w.map.buildings].sort((a, c) => Math.hypot(a.x - w.map.spawn.x, a.y - w.map.spawn.y) - Math.hypot(c.x - w.map.spawn.x, c.y - w.map.spawn.y))[0];
    const inside = { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) };
    ctl.issue(moveTo(w.units.map((u) => u.id), inside));
    runTicks(ctl, 60 * TPS);
    expect(e.buildingsEntered).toBeGreaterThanOrEqual(1);
    expect(e.doorsOpened).toBe(w.stats.doorsOpened);
    expect(e.exploredPct).toBeGreaterThan(0);
    expect(w.report.timeline.some((x) => x.kind === 'BuildingEntered')).toBe(true);
    const total = e.timePhases.approach + e.timePhases.interior + e.timePhases.exfil;
    expect(total).toBeCloseTo(w.tick / TPS, 0);
    expect(e.timePhases.interior).toBeGreaterThan(0);
  });

  it('feeds tiles and insights on the mission end screen', () => {
    const report = { unitStats: {}, history: [], trace: [], timeline: [{ t: 95, kind: 'Reinforcements' as const, value: 3 }], killLog: [], startRounds: 0, startHp: 0, explore: createExploreReport(10, 20) };
    Object.assign(report.explore, { exploredPct: 18, buildingsEntered: 2, containersSearched: 5, lootByResource: { medkit: 1, 'ammo.rifle': 3 }, lootBySource: { trunk: 3, cabinet: 1 }, doorsOpened: 4 });
    const input: MissionEndInput = {
      outcome: 'extracted', objective: 'reach', missionName: 'block', seed: 1, durationSeconds: 200, zombiesTotal: 10, itemRecovered: false,
      spareMagsLeft: 4, soldiers: [], report, map: null, run: null,
    };
    const m = computeMetrics(input);
    expect(m.topLootSharePct).toBe(75);
    expect(m.reinforcementAt).toBe(95);
    const vm = buildMissionEnd(input);
    expect(vm.tiles.map((t) => t.id)).toEqual(['time', 'kills', 'shots', 'casualties', 'explored', 'containers', 'loot']);
    expect(vm.tiles.find((t) => t.id === 'loot')?.value).toBe('4');
    expect(vm.insights.join(' ')).toMatch(/Reinforcements arrived at 1:35/);
    expect(vm.insights.join(' ')).toMatch(/18% of the map/);
  });
});

describe('Search prompt', () => {
  it('appears for a selected soldier next to a known closed container, and orders the search', async () => {
    const { Selection } = await import('../src/input/selection');
    const { nearbyContainer, orderSearchNearby } = await import('../src/input/orders');
    const u = makeSoldier(1, { x: 2.5, y: 0.5 });
    const w = testWorld(['........'], [u]);
    w.containers = [crate({ x: 3 }), crate({ id: 1, x: 7 })];
    const ctl = testController(w);
    const sel = new Selection();
    expect(nearbyContainer(ctl, sel)).toBeNull();
    sel.set([1]);
    expect(nearbyContainer(ctl, sel)?.id).toBe(0);
    expect(orderSearchNearby(ctl, sel)).toBe(true);
    runTicks(ctl, CONTAINERS.trunk.searchSeconds * TPS + 2);
    expect(w.containers[0].state).toBe('searched');
    expect(nearbyContainer(ctl, sel)).toBeNull(); // the other one is too far
  });
});
