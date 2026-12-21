import { describe, expect, it } from 'vitest';
import { COMBAT } from '../src/data/combat';
import { FIRST_MISSION } from '../src/data/missions';
import { nextFireMode } from '../src/data/fireModes';
import { focusFire, moveTo, setFireMode } from '../src/sim/commands';
import { snapshot } from '../src/sim/world';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const OPEN = ['................', '................', '................'];
const tough = { hp: 1e6, maxHp: 1e6 };

describe('fire discipline', () => {
  it('cycles Free -> Return -> Hold -> Free', () => {
    expect(nextFireMode('free')).toBe('return');
    expect(nextFireMode('return')).toBe('hold');
    expect(nextFireMode('hold')).toBe('free');
  });

  it('defaults to free', () => {
    expect(makeController(1).world.units.every((u) => u.fireMode === 'free')).toBe(true);
  });

  it('hold: zero shots at a visible zombie in range', () => {
    const world = testWorld(OPEN, [makeSoldier(1, c(0, 1), { fireMode: 'hold' })], [makeZombie(5, c(5, 1), { moveSpeed: 0 })]);
    runTicks(testController(world), 100);
    expect(world.stats.shotsFired).toBe(0);
  });

  it('return: zero shots at an idle zombie that free fire would shoot', () => {
    // 9 tiles: inside rifle range and soldier sight, outside the Walker's sight, so it stays idle.
    const setup = (fireMode: 'free' | 'return') =>
      testWorld(OPEN, [makeSoldier(1, c(0, 1), { fireMode })], [makeZombie(5, c(9, 1), { moveSpeed: 0, ...tough })]);
    const free = setup('free');
    runTicks(testController(free), 40);
    expect(free.stats.shotsFired).toBeGreaterThan(0);
    const ret = setup('return');
    runTicks(testController(ret), 40);
    expect(ret.zombies[0].targetId).toBeNull();
    expect(ret.stats.shotsFired).toBe(0);
  });

  it('return: shoots a chasing zombie once it is inside returnFireRange', () => {
    const world = testWorld(OPEN, [makeSoldier(1, c(0, 1), { fireMode: 'return', ammo: 30 })], [
      makeZombie(5, c(9, 1), tough),
    ]);
    const ctl = testController(world);
    // Chasing (it sees the soldier at 9 tiles? sight 8 -> step closer first).
    world.zombies[0].pos = c(7, 1);
    runTicks(ctl, 2);
    expect(world.zombies[0].targetId).toBe(1);
    expect(world.stats.shotsFired).toBe(0); // 7 tiles > returnFireRange
    // Walk in until within range; return fire should start.
    while (Math.hypot(world.zombies[0].pos.x - 0.5, 0) > COMBAT.returnFireRange) runTicks(ctl, 1);
    runTicks(ctl, 2);
    expect(world.stats.shotsFired).toBeGreaterThan(0);
  });

  it('return: shoots a zombie that just hit a soldier, even if it is not chasing anymore', () => {
    const world = testWorld(OPEN, [makeSoldier(1, c(0, 1), { fireMode: 'return' })], [
      makeZombie(5, c(8, 1), { ...tough, moveSpeed: 0, lastAttackTick: 0 }),
    ]);
    world.tick = 5;
    world.zombies[0].pos = c(15, 1); // out of its sight: not chasing
    world.units[0].pos = c(8, 1);
    runTicks(testController(world), 1);
    expect(world.stats.shotsFired).toBe(1);
  });

  it('FocusFire overrides hold for that target only', () => {
    const world = testWorld(OPEN, [makeSoldier(1, c(0, 1), { fireMode: 'hold' })], [
      makeZombie(5, c(4, 1), { moveSpeed: 0, ...tough }),
      makeZombie(6, c(6, 1), { moveSpeed: 0 }),
    ]);
    const ctl = testController(world);
    ctl.issue(focusFire([1], 6));
    runTicks(ctl, 400);
    expect(world.zombies[1].diedAt).not.toBeNull();
    const shotsAtFocus = world.stats.shotsFired;
    runTicks(ctl, 100);
    // Focus target dead: hold applies again, so no shots at the other zombie.
    expect(world.stats.shotsFired).toBe(shotsAtFocus);
    expect(world.zombies[0].hp).toBe(tough.hp);
  });

  it('SetFireMode is a command applied on the next tick and obeys pause', () => {
    const ctl = testController(testWorld(OPEN, [makeSoldier(1, c(0, 1)), makeSoldier(2, c(0, 2))]));
    ctl.pause();
    ctl.issue(setFireMode([1, 2], 'hold'));
    ctl.advance(1000);
    expect(ctl.world.units[0].fireMode).toBe('free');
    ctl.resume();
    ctl.tick();
    expect(ctl.world.units.map((u) => u.fireMode)).toEqual(['hold', 'hold']);
  });

  it('is deterministic with mixed fire modes', () => {
    const run = () => {
      const ctl = makeController(21, FIRST_MISSION);
      const ids = ctl.world.units.map((u) => u.id);
      ctl.issue(setFireMode([ids[0]], 'hold'));
      ctl.issue(setFireMode([ids[1]], 'return'));
      ctl.issue(moveTo(ids, { x: 15, y: 10 }));
      for (let i = 0; i < 600; i++) ctl.tick();
      return snapshot(ctl.world);
    };
    expect(run()).toBe(run());
  });
});
