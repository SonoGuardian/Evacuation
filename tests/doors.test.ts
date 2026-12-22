import { describe, expect, it } from 'vitest';
import { NOISE } from '../src/data/noise';
import { moveTo } from '../src/sim/commands';
import { hasLineOfSight, isBehindCover } from '../src/sim/los';
import { isDoorClosed } from '../src/sim/map';
import { findPath } from '../src/sim/pathfinding';
import { snapshot } from '../src/sim/world';
import { asciiMap, makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
/** A wall across the map with one closed door at x=5 and one window at x=12. */
const ROWS = [
  '..................',
  '..................',
  '#####d######W#####',
  '..................',
  '..................',
];

describe('doors and windows (8a)', () => {
  it('a closed door blocks sight until a unit steps on it, then stays open', () => {
    const world = testWorld(ROWS, [makeSoldier(1, c(5, 0))]);
    const beyond = c(5, 4);
    expect(hasLineOfSight(world.map, c(5, 0), beyond)).toBe(false);
    const ctl = testController(world);
    ctl.issue(moveTo([1], { x: 5, y: 4 }));
    runTicks(ctl, 20 * 4);
    expect(isDoorClosed(world.map, 5, 2)).toBe(false);
    expect(world.stats.doorsOpened).toBe(1);
    expect(hasLineOfSight(world.map, c(5, 0), beyond)).toBe(true);
  });

  it('a window lets sight and shots through but blocks movement, and counts as cover', () => {
    const map = asciiMap(ROWS);
    expect(hasLineOfSight(map, c(12, 0), c(12, 4))).toBe(true);
    expect(isBehindCover(map, c(12, 0), c(12, 3), 1.5)).toBe(true);
    const path = findPath(map, { x: 12, y: 1 }, { x: 12, y: 3 })!;
    expect(path.some((t) => t.x === 12 && t.y === 2)).toBe(false);
    expect(path.length).toBeGreaterThan(2);
  });

  it('opening a door makes one footstep-kind noise that zombies investigate', () => {
    // Zombie in hearing range of the door, out of the soldier's footstep radius and sight.
    const z = makeZombie(9, c(5 + NOISE.doorNoiseRadius - 1, 4), { moveSpeed: 0 });
    const s = makeSoldier(1, c(5, 1), { gait: 'sneak' });
    const world = testWorld(ROWS, [s], [z]);
    const ctl = testController(world);
    ctl.issue(moveTo([1], { x: 5, y: 2 }));
    runTicks(ctl, 20 * 2);
    expect(world.stats.doorsOpened).toBe(1);
    expect(world.noises.filter((n) => n.kind === 'shot')).toHaveLength(0);
    expect(z.investigate ?? z.targetId).not.toBeNull();
  });

  it('visited buildings update deterministically', () => {
    const run = () => {
      const ctl = makeController(5);
      const u = ctl.world.units[0];
      // Walk to the first door of building 0, then inside it.
      const map = ctl.world.map;
      const inside = map.buildingId.findIndex((b, i) => b === 0 && map.tiles[i] === 0);
      ctl.issue(moveTo([u.id], { x: inside % map.width, y: Math.floor(inside / map.width) }));
      runTicks(ctl, 20 * 30);
      return { visited: [...ctl.world.visitedBuildings], snap: snapshot(ctl.world) };
    };
    const a = run();
    expect(a.visited).toContain(0);
    expect(run()).toEqual(a);
  });
});
