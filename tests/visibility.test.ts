import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { getRole } from '../src/data/roles';
import { devRefillAmmo, devSpawnZombie } from '../src/sim/commands';
import { squadSees, visibleTiles } from '../src/sim/visibility';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

describe('squad visibility (fog of war)', () => {
  const rows = ['........', '..####..', '........', '........'];

  it('sees open ground in range and not what is behind a wall', () => {
    const world = testWorld(rows, [makeSoldier(1, c(3, 0))]);
    expect(squadSees(world, c(7, 0))).toBe(true);
    expect(squadSees(world, c(3, 2))).toBe(false);
    const tiles = visibleTiles(world);
    expect(tiles[0 * 8 + 7]).toBe(1);
    expect(tiles[2 * 8 + 3]).toBe(0);
    // The wall itself is visible so building outlines show at the edge of vision.
    expect(tiles[1 * 8 + 3]).toBe(1);
  });

  it('does not see past sight range', () => {
    const far = getRole('assault').sightRange + 2;
    const world = testWorld(['.'.repeat(far + 2)], [makeSoldier(1, c(0, 0))]);
    expect(squadSees(world, c(far, 0))).toBe(false);
  });

  it('dead soldiers see nothing', () => {
    const world = testWorld(rows, [makeSoldier(1, c(3, 0), { hp: 0, diedAt: 0 })]);
    expect(squadSees(world, c(4, 0))).toBe(false);
    expect(visibleTiles(world).every((v) => v === 0)).toBe(true);
  });

  it('generated mission: some zombies start out of sight', () => {
    const ctl = makeController(8, { ...FIRST_MISSION, zombies: [{ type: 'walker', count: [8, 8] }] });
    const hidden = ctl.world.zombies.filter((z) => !squadSees(ctl.world, z.pos));
    expect(hidden.length).toBeGreaterThan(0);
  });
});

describe('dev commands', () => {
  it('spawn a zombie at a tile (nearest walkable if blocked) on the next tick', () => {
    const world = testWorld(['....', '.#..'], [makeSoldier(1, c(0, 0))]);
    const ctl = testController(world);
    ctl.issue(devSpawnZombie('walker', { x: 1, y: 1 }));
    expect(world.zombies).toHaveLength(0);
    ctl.tick();
    expect(world.zombies).toHaveLength(1);
    const z = world.zombies[0];
    expect(Math.abs(Math.floor(z.pos.x) - 1) + Math.abs(Math.floor(z.pos.y) - 1)).toBe(1);
    expect(z.id).toBe(1000);
  });

  it('refill ammo and spare magazines', () => {
    const world = testWorld(['....'], [makeSoldier(1, c(0, 0), { ammo: 0, spareMags: 0 })], [makeZombie(5, c(3, 0), { moveSpeed: 0 })]);
    const ctl = testController(world);
    ctl.issue(devRefillAmmo([1]));
    runTicks(ctl, 1);
    expect(world.units[0].spareMags).toBeGreaterThan(0);
    expect(world.units[0].ammo).toBeGreaterThan(0);
  });
});
