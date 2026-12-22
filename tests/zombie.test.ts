import { describe, expect, it } from 'vitest';
import { getZombieDef } from '../src/data/zombies';
import { FIRST_MISSION } from '../src/data/missions';
import { isWalkable } from '../src/sim/map';
import { isAlive } from '../src/sim/unit';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const walker = getZombieDef('walker');
/** Soldiers that can't shoot, so only zombie behaviour is tested. */
const unarmed = { ammo: 0, reloadLeft: 1e9 };

describe('Walker', () => {
  it('once alerted, chases the nearest soldier it can see', () => {
    // Alerted (already hunting): full sightRange applies, not the shorter idleSight.
    const world = testWorld(['..........'], [makeSoldier(1, { x: 0.5, y: 0.5 }, unarmed)], [
      makeZombie(5, { x: 7.5, y: 0.5 }, { targetId: 1 }),
    ]);
    const c = testController(world);
    runTicks(c, 20);
    expect(world.zombies[0].targetId).toBe(1);
    expect(world.zombies[0].pos.x).toBeLessThan(7.5 - walker.moveSpeed * 0.9);
  });

  it('ignores soldiers it cannot see (behind walls)', () => {
    const world = testWorld(['.....', '#####', '.....'], [makeSoldier(1, { x: 0.5, y: 0.5 }, unarmed)], [
      makeZombie(5, { x: 2.5, y: 2.5 }),
    ]);
    runTicks(testController(world), 40);
    expect(world.zombies[0].targetId).toBeNull();
    expect(world.zombies[0].pos).toEqual({ x: 2.5, y: 2.5 });
  });

  it('ignores soldiers out of sight range', () => {
    const row = '.'.repeat(walker.sightRange + 4);
    const world = testWorld([row], [makeSoldier(1, { x: 0.5, y: 0.5 }, unarmed)], [
      makeZombie(5, { x: walker.sightRange + 2.5, y: 0.5 }),
    ]);
    runTicks(testController(world), 20);
    expect(world.zombies[0].targetId).toBeNull();
  });

  it('walks around obstacles to reach its target (sees over cover, cannot walk through it)', () => {
    const world = testWorld(['.......', 'CCCCC..', '.......'], [makeSoldier(1, { x: 1.5, y: 2.5 }, unarmed)], [
      makeZombie(5, { x: 1.5, y: 0.5 }),
    ]);
    runTicks(testController(world), 200);
    const z = world.zombies[0];
    expect(Math.hypot(z.pos.x - 1.5, z.pos.y - 2.5)).toBeLessThanOrEqual(walker.attackRange);
    expect(isWalkable(world.map, Math.floor(z.pos.x), Math.floor(z.pos.y))).toBe(true);
  });

  it('deals melee damage at its attack rate and can kill a soldier', () => {
    const world = testWorld(['....'], [makeSoldier(1, { x: 0.5, y: 0.5 }, unarmed)], [makeZombie(5, { x: 1.5, y: 0.5 })]);
    const c = testController(world);
    const s = world.units[0];
    runTicks(c, 1);
    expect(s.hp).toBe(s.maxHp - walker.attackDamage);
    runTicks(c, Math.round(walker.attackInterval * 20) - 1);
    expect(s.hp).toBe(s.maxHp - walker.attackDamage);
    runTicks(c, 1);
    expect(s.hp).toBe(s.maxHp - 2 * walker.attackDamage);
    runTicks(c, 20 * 60);
    expect(isAlive(s)).toBe(false);
    expect(world.outcome).toBe('failed');
  });

  it('spawn away from the squad on walkable tiles, as the mission says', () => {
    const c = makeController(8, FIRST_MISSION);
    const { zombies, map } = c.world;
    // All types together; the quiet-route rule may drop a few that cannot be moved clear of the detour.
    const max = FIRST_MISSION.zombies.reduce((n, z) => n + z.count[1], 0);
    expect(zombies.length).toBeGreaterThanOrEqual(FIRST_MISSION.zombies[0].count[0]);
    expect(zombies.length).toBeLessThanOrEqual(max);
    const ids = new Set([...c.world.units, ...zombies].map((x) => x.id));
    expect(ids.size).toBe(c.world.units.length + zombies.length);
    for (const z of zombies) {
      expect(isWalkable(map, Math.floor(z.pos.x), Math.floor(z.pos.y))).toBe(true);
      expect(Math.hypot(z.pos.x - 0.5 - map.spawn.x, z.pos.y - 0.5 - map.spawn.y)).toBeGreaterThanOrEqual(
        FIRST_MISSION.minSpawnDistance,
      );
    }
  });
});
