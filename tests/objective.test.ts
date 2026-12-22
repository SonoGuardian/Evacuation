import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION } from '../src/data/missions';
import { OBJECTIVE_PLACEMENT, REACH, RETRIEVE } from '../src/data/objectives';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { applyDamage } from '../src/sim/combat';
import { devCompleteObjective, devTeleport } from '../src/sim/commands';
import { countReachable, isWalkable } from '../src/sim/map';
import { createObjectiveState } from '../src/sim/objective';
import { hasQuietRoute, routeStops } from '../src/sim/quietRoute';
import { tileOf } from '../src/sim/types';
import { type World, createWorld } from '../src/sim/world';
import { makeController, makeSoldier, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const OPEN = Array.from({ length: 6 }, () => '..............');
const TPS = 20;

function reachWorld(positions: { x: number; y: number }[]): World {
  const world = testWorld(OPEN, positions.map((p, i) => makeSoldier(i + 1, p)));
  world.objective = createObjectiveState(REACH);
  world.objective.zone = { x: 10, y: 2 };
  return world;
}

function retrieveWorld(): World {
  const world = testWorld(OPEN, [makeSoldier(1, c(1, 2)), makeSoldier(2, c(1, 3))]);
  world.objective = createObjectiveState(RETRIEVE);
  world.objective.zone = { x: 12, y: 2 };
  world.objective.items = [{ pos: c(5, 2), carriedBy: null, searchTimer: 0, hint: null }];
  return world;
}

describe('reach objective', () => {
  it('succeeds when all living soldiers stay in the zone for the hold time', () => {
    const world = reachWorld([c(10, 2), c(11, 2)]);
    const ctl = testController(world);
    runTicks(ctl, REACH.type === 'reach' ? REACH.holdSeconds * TPS - 1 : 0);
    expect(world.outcome).toBeNull();
    runTicks(ctl, 1);
    expect(world.outcome).toBe('extracted');
  });

  it('does not succeed while one soldier is outside', () => {
    const world = reachWorld([c(10, 2), c(2, 2)]);
    runTicks(testController(world), 5 * TPS);
    expect(world.outcome).toBeNull();
    expect(world.objective.holdTimer).toBe(0);
  });

  it('a dead soldier outside the zone does not block extraction', () => {
    const world = reachWorld([c(10, 2), c(2, 2)]);
    applyDamage(world, world.units[1], 1e6);
    runTicks(testController(world), 2 * TPS);
    expect(world.outcome).toBe('extracted');
  });

  it('squad dead and objective complete in the same tick = failed', () => {
    const world = reachWorld([c(10, 2)]);
    const ctl = testController(world);
    runTicks(ctl, REACH.type === 'reach' ? REACH.holdSeconds * TPS - 1 : 0);
    applyDamage(world, world.units[0], 1e6);
    world.objective.complete = true; // as if the hold finished on this very tick
    runTicks(ctl, 1);
    expect(world.outcome).toBe('failed');
  });
});

describe('retrieve objective', () => {
  const search = RETRIEVE.type === 'retrieve' ? RETRIEVE.searchSeconds : 0;

  it('picks up the case after the search time, then extracting succeeds with the case', () => {
    const world = retrieveWorld();
    const ctl = testController(world);
    world.units[0].pos = c(5, 2);
    runTicks(ctl, search * TPS - 1);
    expect(world.objective.items[0]?.carriedBy).toBeNull();
    runTicks(ctl, 1);
    expect(world.objective.items[0]?.carriedBy).toBe(1);
    // Zone is not enough without everyone; move both in.
    world.units[0].pos = c(12, 2);
    world.units[1].pos = c(12, 3);
    runTicks(ctl, 2 * TPS);
    expect(world.outcome).toBe('extracted');
    expect(world.stats.itemRecovered).toBe(true);
  });

  it('standing in the zone without the case does not extract', () => {
    const world = retrieveWorld();
    world.units[0].pos = c(12, 2);
    world.units[1].pos = c(12, 3);
    runTicks(testController(world), 5 * TPS);
    expect(world.outcome).toBeNull();
  });

  it('the case moves with the carrier and drops where the carrier dies; it can be picked up again', () => {
    const world = retrieveWorld();
    const ctl = testController(world);
    world.units[0].pos = c(5, 2);
    runTicks(ctl, search * TPS);
    world.units[0].pos = c(8, 4);
    runTicks(ctl, 1);
    expect(world.objective.items[0]?.pos).toEqual(c(8, 4));
    applyDamage(world, world.units[0], 1e6);
    runTicks(ctl, 1);
    expect(world.objective.items[0]?.carriedBy).toBeNull();
    expect(tileOf(world.objective.items[0]!.pos)).toEqual({ x: 8, y: 4 });
    world.units[1].pos = c(8, 3);
    runTicks(ctl, search * TPS);
    expect(world.objective.items[0]?.carriedBy).toBe(2);
  });
});

describe('objective placement', () => {
  for (const mission of [FIRST_MISSION, DISTRICT_MISSION]) {
    it(`${mission.id}: zone${mission.objective.type === 'retrieve' ? ' and item' : ''} reachable, quiet route exists (50 seeds)`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        const world = createWorld(seed, mission, STARTING_SQUAD);
        const { map, objective } = world;
        const zone = objective.zone!;
        expect(isWalkable(map, zone.x, zone.y)).toBe(true);
        const edge = zone.x === 0 || zone.y === 0 || zone.x === map.width - 1 || zone.y === map.height - 1;
        expect(edge).toBe(true);
        if (mission.objective.type === 'retrieve') {
          const item = tileOf(objective.items[0]!.pos);
          expect(isWalkable(map, item.x, item.y)).toBe(true);
        }
        // Whole map is one connected area, so every stop is reachable from spawn.
        expect(countReachable(map, map.spawn)).toBeGreaterThan(0);
        expect([seed, hasQuietRoute(world, routeStops(world), OBJECTIVE_PLACEMENT.quietClearance)]).toEqual([seed, true]);
      }
    });
  }

  it('is deterministic for a seed', () => {
    const a = createWorld(9, DISTRICT_MISSION, STARTING_SQUAD);
    const b = createWorld(9, DISTRICT_MISSION, STARTING_SQUAD);
    expect(a.objective).toEqual(b.objective);
    expect(a.zombies).toEqual(b.zombies);
  });

  it('extraction is far from spawn', () => {
    const world = createWorld(3, FIRST_MISSION, STARTING_SQUAD);
    const z = world.objective.zone!;
    expect(Math.hypot(z.x - world.map.spawn.x, z.y - world.map.spawn.y)).toBeGreaterThan(world.map.width / 2);
  });
});

describe('dev shortcuts', () => {
  it('teleport puts the squad in the zone and the mission extracts', () => {
    const ctl = makeController(3, FIRST_MISSION);
    const zone = ctl.world.objective.zone!;
    ctl.issue(devTeleport(ctl.world.units.map((u) => u.id), zone));
    for (let i = 0; i < 40 && !ctl.world.outcome; i++) ctl.tick();
    expect(ctl.world.outcome).toBe('extracted');
  });

  it('complete objective ends a retrieve mission with the case recovered', () => {
    const ctl = makeController(3, DISTRICT_MISSION);
    ctl.issue(devCompleteObjective());
    ctl.tick();
    expect(ctl.world.outcome).toBe('extracted');
    expect(ctl.world.stats.itemRecovered).toBe(true);
  });
});
