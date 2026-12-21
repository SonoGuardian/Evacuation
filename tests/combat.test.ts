import { describe, expect, it } from 'vitest';
import { COMBAT } from '../src/data/combat';
import { WEAPONS, getWeapon } from '../src/data/weapons';
import { applyDamage, damageAt, hitChance, rangeAccuracyFactor } from '../src/sim/combat';
import { focusFire } from '../src/sim/commands';
import { Rng } from '../src/sim/rng';
import { isOutOfAmmo } from '../src/sim/soldierAi';
import { isAlive } from '../src/sim/unit';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const rifle = getWeapon('rifle');
const OPEN = ['............', '............', '............'];

describe('hit roll', () => {
  it('hits best inside the optimal range', () => {
    const [a, b] = rifle.optimalRange;
    for (const d of [a, (a + b) / 2, b]) expect(rangeAccuracyFactor(rifle, d)).toBe(1);
    expect(hitChance(rifle, { distance: (a + b) / 2, targetInCover: false, shooterMoving: false })).toBeCloseTo(
      rifle.accuracy,
    );
  });

  it('is slightly worse closer than optimal, down to closeFactor at point blank', () => {
    const [a] = rifle.optimalRange;
    expect(rangeAccuracyFactor(rifle, 0)).toBeCloseTo(rifle.closeFactor);
    const mid = rangeAccuracyFactor(rifle, a / 2);
    expect(mid).toBeGreaterThan(rifle.closeFactor);
    expect(mid).toBeLessThan(1);
  });

  it('drops past optimal range, faster the farther it goes, to farFactor at max range', () => {
    const b = rifle.optimalRange[1];
    const span = rifle.range - b;
    const f = (k: number) => rangeAccuracyFactor(rifle, b + span * k);
    expect(f(1)).toBeCloseTo(rifle.farFactor);
    const firstQuarterDrop = f(0) - f(0.25);
    const lastQuarterDrop = f(0.75) - f(1);
    expect(lastQuarterDrop).toBeGreaterThan(firstQuarterDrop * 2);
    // Close range penalty is mild compared with long range.
    expect(1 - rifle.closeFactor).toBeLessThan(1 - rifle.farFactor);
  });

  it('every weapon has a sane curve', () => {
    for (const w of Object.values(WEAPONS)) {
      expect(w.optimalRange[0]).toBeLessThanOrEqual(w.optimalRange[1]);
      expect(w.optimalRange[1]).toBeLessThan(w.range);
      for (let d = 0; d <= w.range; d += 0.5) {
        const k = rangeAccuracyFactor(w, d);
        expect(k).toBeGreaterThan(0);
        expect(k).toBeLessThanOrEqual(1);
      }
    }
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
      const chance = hitChance(rifle, { distance: 5, targetInCover: inCover, shooterMoving: false });
      let hits = 0;
      for (let i = 0; i < 4000; i++) if (rng.next() < chance) hits++;
      return hits / 4000;
    };
    expect(rate(false)).toBeCloseTo(rifle.accuracy, 1);
    expect(rate(true)).toBeCloseTo(rifle.accuracy / 2, 1);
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

  it('reload after emptying the magazine, using a spare one', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 }, { ammo: 1, spareMags: 2 })], [
      makeZombie(5, { x: 4.5, y: 1.5 }, { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }),
    ]);
    const c = testController(world);
    runTicks(c, 1);
    const u = world.units[0];
    expect(u.ammo).toBe(0);
    expect(u.reloadLeft).toBeCloseTo(rifle.reloadTime);
    runTicks(c, Math.round(rifle.reloadTime * 20) - 1);
    expect(u.ammo).toBe(0);
    runTicks(c, 1);
    // Reload finished this tick; the soldier may already have fired the first round of the new magazine.
    expect(u.ammo).toBeGreaterThanOrEqual(rifle.magazine - 1);
    expect(u.spareMags).toBe(1);
  });

  it('stop firing when the last magazine is empty', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 }, { ammo: 2, spareMags: 0 })], [
      makeZombie(5, { x: 4.5, y: 1.5 }, { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }),
    ]);
    const c = testController(world);
    runTicks(c, 100);
    const u = world.units[0];
    expect(u.ammo).toBe(0);
    expect(u.reloadLeft).toBe(0);
    expect(isOutOfAmmo(u)).toBe(true);
    expect(c.world.zombies[0].hp).toBeGreaterThan(10_000 - 2 * rifle.damage - 1);
  });

  it('counts rounds: each shot uses one', () => {
    const world = testWorld(OPEN, [makeSoldier(1, { x: 0.5, y: 1.5 })], [
      makeZombie(5, { x: 4.5, y: 1.5 }, { moveSpeed: 0, hp: 10_000, maxHp: 10_000 }),
    ]);
    const c = testController(world);
    let fired = 0;
    for (let i = 0; i < 60; i++) {
      c.tick();
      fired += world.shots.filter((s) => s.tick === world.tick - 1).length;
    }
    expect(fired).toBeGreaterThan(5);
    expect(world.units[0].ammo).toBe(rifle.magazine - fired);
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

