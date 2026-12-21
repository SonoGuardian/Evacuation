import { describe, expect, it } from 'vitest';
import { COMBAT } from '../src/data/combat';
import { getWeapon } from '../src/data/weapons';
import { applyDamage, damageAt, hitChance } from '../src/sim/combat';
import { focusFire } from '../src/sim/commands';
import { Rng } from '../src/sim/rng';
import { isAlive } from '../src/sim/unit';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const rifle = getWeapon('rifle');
const OPEN = ['............', '............', '............'];

describe('hit roll', () => {
  it('uses base accuracy at short range', () => {
    expect(hitChance(rifle, { distance: 3, targetInCover: false, shooterMoving: false })).toBeCloseTo(rifle.accuracy);
  });

  it('drops with distance past falloffStart', () => {
    const near = hitChance(rifle, { distance: rifle.falloffStart, targetInCover: false, shooterMoving: false });
    const far = hitChance(rifle, { distance: rifle.range, targetInCover: false, shooterMoving: false });
    expect(far).toBeCloseTo(near * COMBAT.longRangeAccuracyFactor);
  });

  it('is reduced by cover and by moving', () => {
    const base = hitChance(rifle, { distance: 3, targetInCover: false, shooterMoving: false });
    expect(hitChance(rifle, { distance: 3, targetInCover: true, shooterMoving: false })).toBeCloseTo(
      base * COMBAT.coverHitMultiplier,
    );
    expect(hitChance(rifle, { distance: 3, targetInCover: false, shooterMoving: true })).toBeLessThan(base);
  });

  it('cover lowers the observed hit rate over many seeded rolls', () => {
    const rate = (inCover: boolean) => {
      const rng = new Rng(9);
      const chance = hitChance(rifle, { distance: 4, targetInCover: inCover, shooterMoving: false });
      let hits = 0;
      for (let i = 0; i < 4000; i++) if (rng.next() < chance) hits++;
      return hits / 4000;
    };
    expect(rate(false)).toBeCloseTo(0.7, 1);
    expect(rate(true)).toBeCloseTo(0.35, 1);
  });
});

describe('damage and death', () => {
  it('falls off with distance down to minDamageFactor', () => {
    expect(damageAt(rifle, 2)).toBe(rifle.damage);
    expect(damageAt(rifle, rifle.range)).toBeCloseTo(rifle.damage * rifle.minDamageFactor);
    expect(damageAt(rifle, (rifle.falloffStart + rifle.range) / 2)).toBeLessThan(rifle.damage);
  });

  it('kills at 0 HP, records the tick and stops movement', () => {
    const world = testWorld(OPEN, [], [makeZombie(5, { x: 1.5, y: 1.5 }, { path: [{ x: 2, y: 1 }] })]);
    world.tick = 42;
    const z = world.zombies[0];
    applyDamage(world, z, 50);
    expect(isAlive(z)).toBe(true);
    applyDamage(world, z, 500);
    expect(z.hp).toBe(0);
    expect(z.diedAt).toBe(42);
    expect(z.path).toEqual([]);
  });

  it('soldiers shoot the nearest visible zombie on their own and eventually kill it', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 })], [makeZombie(5, { x: 5.5, y: 1.5 }, { moveSpeed: 0 })]);
    const c = testController(world);
    runTicks(c, 1);
    expect(world.shots).toHaveLength(1);
    expect(world.units[0].targetId).toBe(5);
    runTicks(c, 200);
    expect(isAlive(world.zombies[0])).toBe(false);
  });

  it('do not shoot through walls', () => {
    const world = testWorld(['...#....'], [makeSoldier(1, { x: 0.5, y: 0.5 })], [makeZombie(5, { x: 6.5, y: 0.5 }, { moveSpeed: 0 })]);
    runTicks(testController(world), 40);
    expect(world.units[0].targetId).toBeNull();
    expect(world.zombies[0].hp).toBe(world.zombies[0].maxHp);
  });

  it('do not shoot beyond weapon range', () => {
    const world = testWorld(
      ['......................'],
      [makeSoldier(1, { x: 0.5, y: 0.5 })],
      [makeZombie(5, { x: rifle.range + 2.5, y: 0.5 }, { moveSpeed: 0 })],
    );
    runTicks(testController(world), 20);
    expect(world.units[0].targetId).toBeNull();
  });

  it('reload after emptying the magazine', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 }, { ammo: 1 })], [
      makeZombie(5, { x: 4.5, y: 1.5 }, { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }),
    ]);
    const c = testController(world);
    runTicks(c, 1);
    const u = world.units[0];
    expect(u.ammo).toBe(0);
    expect(u.reloadLeft).toBeCloseTo(rifle.reloadTime);
    runTicks(c, Math.ceil(rifle.reloadTime * 20) - 1);
    expect(world.shots.filter((s) => s.shooterId === 1).length).toBeLessThanOrEqual(1);
    runTicks(c, 2);
    expect(u.ammo).toBeGreaterThan(rifle.magazine - 2);
  });

  it('FocusFire makes soldiers prefer the ordered target over a nearer one', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 })], [
      makeZombie(5, { x: 3.5, y: 1.5 }, { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }),
      makeZombie(6, { x: 7.5, y: 1.5 }, { moveSpeed: 0 }),
    ]);
    const c = testController(world);
    runTicks(c, 3);
    expect(world.units[0].targetId).toBe(5);
    c.issue(focusFire([1], 6));
    runTicks(c, 1);
    expect(world.units[0].focusTargetId).toBe(6);
    expect(world.units[0].targetId).toBe(6);
    runTicks(c, 300);
    expect(isAlive(world.zombies[1])).toBe(false);
    expect(world.units[0].focusTargetId).toBeNull();
    expect(world.units[0].targetId).toBe(5);
  });
});
