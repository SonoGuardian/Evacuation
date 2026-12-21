import { describe, expect, it } from 'vitest';
import { SIM_CONFIG } from '../src/data/sim';
import { holdPosition, moveTo } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { isWalkable } from '../src/sim/map';
import { tileOf } from '../src/sim/types';
import type { World } from '../src/sim/world';
import { asciiMap, makeController, runTicks } from './helpers';

function corridorWorld(): World {
  const map = asciiMap(['..........', '..........', '..........']);
  return {
    seed: 0,
    tick: 0,
    map,
    rng: { state: 0 } as World['rng'],
    units: [
      { id: 1, soldierId: 'a', roleId: 'assault', hp: 100, moveSpeed: 2, pos: { x: 0.5, y: 1.5 }, path: [], moveTarget: null, stance: 'normal' },
      { id: 2, soldierId: 'b', roleId: 'medic', hp: 100, moveSpeed: 2, pos: { x: 0.5, y: 0.5 }, path: [], moveTarget: null, stance: 'normal' },
    ],
  };
}

describe('movement', () => {
  it('moves a unit to the target at its speed and stops there', () => {
    const c = new SimController(corridorWorld(), SIM_CONFIG);
    const u = c.world.units[0];
    c.issue(moveTo([1], { x: 6, y: 1 }));
    // 6 tiles at 2 tiles/s = 3 s = 60 ticks.
    runTicks(c, 30);
    expect(u.pos.x).toBeCloseTo(3.5, 5);
    expect(u.moveTarget).toEqual({ x: 6, y: 1 });
    runTicks(c, 30);
    expect(u.pos).toEqual({ x: 6.5, y: 1.5 });
    expect(u.moveTarget).toBeNull();
    expect(u.path).toEqual([]);
    runTicks(c, 10);
    expect(u.pos).toEqual({ x: 6.5, y: 1.5 });
  });

  it('spreads a group over different tiles around the target', () => {
    const c = makeController(3);
    const ids = c.world.units.map((u) => u.id);
    const target = c.world.map.spawn;
    c.issue(moveTo(ids, { x: target.x, y: target.y + 4 }));
    runTicks(c, 400);
    const tiles = c.world.units.map((u) => `${tileOf(u.pos).x},${tileOf(u.pos).y}`);
    expect(new Set(tiles).size).toBe(ids.length);
    for (const u of c.world.units) {
      expect(u.moveTarget).toBeNull();
      expect(isWalkable(c.world.map, tileOf(u.pos).x, tileOf(u.pos).y)).toBe(true);
    }
  });

  it('walks to the nearest walkable tile when ordered onto a wall', () => {
    const map = asciiMap(['.....', '..#..', '.....']);
    const world = corridorWorld();
    world.map = map;
    world.units = [world.units[0]];
    const c = new SimController(world, SIM_CONFIG);
    c.issue(moveTo([1], { x: 2, y: 1 }));
    runTicks(c, 100);
    const t = tileOf(c.world.units[0].pos);
    expect(isWalkable(map, t.x, t.y)).toBe(true);
    expect(Math.abs(t.x - 2) + Math.abs(t.y - 1)).toBe(1);
  });

  it('HoldPosition stops the unit within one tile and marks it holding', () => {
    const c = new SimController(corridorWorld(), SIM_CONFIG);
    const u = c.world.units[0];
    c.issue(moveTo([1], { x: 9, y: 1 }));
    runTicks(c, 20);
    c.issue(holdPosition([1]));
    runTicks(c, 40);
    expect(u.stance).toBe('hold');
    expect(u.moveTarget).toBeNull();
    expect(u.pos.x).toBeLessThan(4);
    expect(u.pos.x % 1).toBeCloseTo(0.5);
  });

  it('a new MoveTo clears the hold stance', () => {
    const c = new SimController(corridorWorld(), SIM_CONFIG);
    c.issue(holdPosition([1]));
    c.issue(moveTo([1], { x: 3, y: 1 }));
    runTicks(c, 1);
    expect(c.world.units[0].stance).toBe('normal');
  });
});
