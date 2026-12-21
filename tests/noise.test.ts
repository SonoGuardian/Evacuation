import { describe, expect, it } from 'vitest';
import { getWeapon } from '../src/data/weapons';
import { emitNoise } from '../src/sim/noise';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
/** Open area split by a wall with one door, so zombies behind it can hear but not see. */
const ROWS = [
  '....................',
  '....................',
  '##########D#########',
  '....................',
  '....................',
];

describe('noise', () => {
  it('a zombie in range walks toward the sound', () => {
    const world = testWorld(ROWS, [], [makeZombie(5, c(15, 4))]);
    emitNoise(world, c(2, 0), 20);
    const z = world.zombies[0];
    expect(z.investigate).toEqual({ x: 2, y: 0 });
    expect(z.path.length).toBeGreaterThan(0);
    runTicks(testController(world), 20 * 30);
    expect(Math.floor(z.pos.x)).toBe(2);
    expect(Math.floor(z.pos.y)).toBe(0);
    expect(z.investigate).toBeNull();
  });

  it('zombies out of range do not react', () => {
    const world = testWorld(ROWS, [], [makeZombie(5, c(19, 4))]);
    emitNoise(world, c(0, 0), 5);
    expect(world.zombies[0].investigate).toBeNull();
    expect(world.zombies[0].path).toEqual([]);
  });

  it('a zombie chasing a soldier ignores noise', () => {
    const world = testWorld(ROWS, [], [makeZombie(5, c(15, 4), { targetId: 1 })]);
    emitNoise(world, c(2, 0), 30);
    expect(world.zombies[0].investigate).toBeNull();
  });

  it('gunfire draws zombies that could not see the shooter', () => {
    const rifle = getWeapon('rifle');
    // Soldier shoots a zombie in front; another zombie sits behind the wall, out of sight.
    const world = testWorld(
      ROWS,
      [makeSoldier(1, c(2, 0))],
      [makeZombie(5, c(8, 0), { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }), makeZombie(6, c(12, 4))],
    );
    expect(Math.hypot(12 - 2, 4)).toBeLessThan(rifle.noiseRadius);
    const ctl = testController(world);
    runTicks(ctl, 2);
    expect(world.zombies[1].investigate).not.toBeNull();
    runTicks(ctl, 20 * 8);
    // It came through the door and is now chasing the soldier it can see.
    expect(world.zombies[1].pos.y).toBeLessThan(2);
    expect(world.zombies[1].targetId).toBe(1);
  });
});
