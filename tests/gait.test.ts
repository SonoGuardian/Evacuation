import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { NOISE } from '../src/data/noise';
import { moveTo, setFireMode, setGait } from '../src/sim/commands';
import { snapshot } from '../src/sim/world';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const quiet = { ammo: 0, spareMags: 0, fireMode: 'hold' as const };
/** 16 wide, 5 tall, open. Soldier walks along row 0; zombie waits on row 3 (3 tiles off the path). */
const OPEN = Array.from({ length: 5 }, () => '................');

function walkPast(gait: 'walk' | 'sneak') {
  const world = testWorld(OPEN, [makeSoldier(1, c(0, 0), { ...quiet, gait })], [makeZombie(5, c(8, 3), { moveSpeed: 0 })]);
  const ctl = testController(world);
  ctl.issue(moveTo([1], { x: 15, y: 0 }));
  runTicks(ctl, 20 * 20);
  return world;
}

describe('gait', () => {
  it('sneaking moves at half speed', () => {
    const run = (gait: 'walk' | 'sneak') => {
      const world = testWorld(OPEN, [makeSoldier(1, c(0, 0), { ...quiet, gait })], []);
      const ctl = testController(world);
      ctl.issue(moveTo([1], { x: 15, y: 0 }));
      runTicks(ctl, 21); // 1 tick to apply the order + 20 ticks (1 s) of walking
      return world.units[0].pos.x - 0.5;
    };
    expect(NOISE.gait.sneak.speedFactor).toBe(0.5);
    expect(run('sneak')).toBeCloseTo(run('walk') * 0.5, 5);
  });

  it('a sneaking soldier passes an idle zombie 3 tiles away without waking it', () => {
    const world = walkPast('sneak');
    expect(world.units[0].pos.x).toBeCloseTo(15.5);
    expect(world.zombies[0].targetId).toBeNull();
    expect(world.zombies[0].investigate).toBeNull();
  });

  it('a walking soldier at 3 tiles wakes it', () => {
    const world = walkPast('walk');
    expect(world.zombies[0].targetId !== null || world.zombies[0].investigate !== null).toBe(true);
  });

  it('footsteps wake zombies in radius only while moving (heard through a wall)', () => {
    const map = ['........', '#######D', '........'];
    const make = () =>
      testWorld(map, [makeSoldier(1, c(3, 0), quiet)], [makeZombie(5, c(3, 2), { moveSpeed: 0 })]);
    const standing = make();
    runTicks(testController(standing), 40);
    expect(standing.zombies[0].investigate).toBeNull();

    const moving = make();
    const ctl = testController(moving);
    ctl.issue(moveTo([1], { x: 6, y: 0 }));
    runTicks(ctl, 5);
    // Walls don't muffle sound; it walks around through the door to investigate.
    expect(moving.zombies[0].investigate).not.toBeNull();
    expect(moving.zombies[0].targetId).toBeNull();
  });

  it('SetGait changes only the named units', () => {
    const ctl = makeController();
    ctl.issue(setGait([1, 3], 'sneak'));
    ctl.tick();
    expect(ctl.world.units.map((u) => u.gait)).toEqual(['sneak', 'walk', 'sneak', 'walk']);
  });

  it('is deterministic with mixed gaits and fire modes', () => {
    const run = () => {
      const ctl = makeController(7, FIRST_MISSION);
      ctl.issue(setGait([1, 2], 'sneak'));
      ctl.issue(setFireMode([3], 'return'));
      ctl.issue(moveTo([1, 2, 3, 4], { x: 20, y: 10 }));
      runTicks(ctl, 600);
      return snapshot(ctl.world);
    };
    expect(run()).toBe(run());
  });
});
