import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION, MISSIONS } from '../src/data/missions';
import { ZOMBIES } from '../src/data/zombies';
import { countReachable, countWalkable } from '../src/sim/map';
import { createWorld } from '../src/sim/world';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

describe('mission outcome', () => {
  it('is "cleared" when every zombie is dead, and the sim stops', () => {
    const world = testWorld(['..........'], [makeSoldier(1, c(0, 0))], [makeZombie(5, c(5, 0), { moveSpeed: 0, hp: 1 })]);
    const ctl = testController(world);
    runTicks(ctl, 40);
    expect(world.outcome).toBe('cleared');
    expect(world.stats.kills).toBe(1);
    expect(world.stats.shotsFired).toBeGreaterThanOrEqual(world.stats.hits);
    const tick = world.tick;
    runTicks(ctl, 10);
    expect(ctl.advance(1000)).toBe(0);
    expect(world.tick).toBe(tick);
  });

  it('is "failed" when every soldier is dead', () => {
    const world = testWorld(['....'], [makeSoldier(1, c(0, 0), { ammo: 0, spareMags: 0, hp: 1 })], [makeZombie(5, c(1, 0))]);
    runTicks(testController(world), 5);
    expect(world.outcome).toBe('failed');
  });

  it('never ends on a mission without zombies', () => {
    const ctl = makeController(3);
    runTicks(ctl, 100);
    expect(ctl.world.outcome).toBeNull();
  });
});

describe('missions', () => {
  it('the first map has exactly 2 Runners', () => {
    const world = createWorld(11, FIRST_MISSION, STARTING_SQUAD);
    expect(world.zombies.filter((z) => z.type === 'runner')).toHaveLength(2);
    expect(world.zombies.filter((z) => z.type === 'walker').length).toBeGreaterThanOrEqual(6);
  });

  it('the district map is larger, connected and has more zombies', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const world = createWorld(seed, DISTRICT_MISSION, STARTING_SQUAD);
      expect(world.map.width * world.map.height).toBeGreaterThan(
        FIRST_MISSION.map.width * FIRST_MISSION.map.height * 2,
      );
      expect(countReachable(world.map, world.map.spawn)).toBe(countWalkable(world.map));
      expect(world.zombies.length).toBeGreaterThanOrEqual(18);
    }
  });

  it('every mission uses known zombie types and has a unique id', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) for (const g of m.zombies) expect(ZOMBIES[g.type]).toBeDefined();
  });
});

describe('Runner', () => {
  it('is faster and more fragile than a Walker', () => {
    expect(ZOMBIES.runner.moveSpeed).toBeGreaterThan(ZOMBIES.walker.moveSpeed * 2);
    expect(ZOMBIES.runner.maxHp).toBeLessThan(ZOMBIES.walker.maxHp / 2);
  });

  it('closes distance much faster than a Walker', () => {
    const unarmed = { ammo: 0, spareMags: 0 };
    const world = testWorld(['..............'], [makeSoldier(1, c(0, 0), unarmed)], [
      makeZombie(5, c(9, 0), { targetId: 1 }),
      makeZombie(6, c(9, 0), { type: 'runner', moveSpeed: ZOMBIES.runner.moveSpeed, targetId: 1 }),
    ]);
    runTicks(testController(world), 20);
    const walker = world.zombies[0];
    const runner = world.zombies[1];
    expect(9.5 - runner.pos.x).toBeGreaterThan((9.5 - walker.pos.x) * 2);
  });
});
