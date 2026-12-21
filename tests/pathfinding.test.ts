import { describe, expect, it } from 'vitest';
import { CITY_BLOCK_MAP } from '../src/data/maps';
import { isWalkable } from '../src/sim/map';
import { generateCityMap } from '../src/sim/mapgen';
import { findPath, pathLength } from '../src/sim/pathfinding';
import { Rng } from '../src/sim/rng';
import { asciiMap } from './helpers';

describe('A* pathfinding', () => {
  it('finds a straight path on open ground', () => {
    const map = asciiMap(['.....', '.....', '.....']);
    const path = findPath(map, { x: 0, y: 1 }, { x: 4, y: 1 });
    expect(path).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
    ]);
  });

  it('returns an empty path when already at the goal', () => {
    const map = asciiMap(['...']);
    expect(findPath(map, { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });

  it('goes around walls through a door', () => {
    const map = asciiMap([
      '.....',
      '.###.',
      '.#.D.',
      '.###.',
    ]);
    const path = findPath(map, { x: 2, y: 2 }, { x: 4, y: 2 });
    expect(path).toEqual([
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ]);
  });

  it('never passes through walls or cover', () => {
    const map = asciiMap([
      '.......',
      '.#####.',
      '...C...',
      '.#####.',
      '.......',
    ]);
    const path = findPath(map, { x: 0, y: 2 }, { x: 6, y: 2 });
    expect(path).not.toBeNull();
    for (const p of path ?? []) expect(isWalkable(map, p.x, p.y)).toBe(true);
  });

  it('does not cut wall corners diagonally', () => {
    const map = asciiMap([
      '.#',
      '..',
    ]);
    const path = findPath(map, { x: 0, y: 0 }, { x: 1, y: 1 });
    expect(path).toEqual([
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ]);
  });

  it('uses diagonals on open ground (octile-optimal length)', () => {
    const map = asciiMap(['....', '....', '....', '....']);
    const path = findPath(map, { x: 0, y: 0 }, { x: 3, y: 3 }) ?? [];
    expect(path).toHaveLength(3);
    expect(pathLength({ x: 0, y: 0 }, path)).toBeCloseTo(3 * Math.SQRT2);
  });

  it('returns null for blocked or unreachable goals', () => {
    const map = asciiMap([
      '..#..',
      '..#..',
    ]);
    expect(findPath(map, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
    expect(findPath(map, { x: 0, y: 0 }, { x: 4, y: 1 })).toBeNull();
  });

  it('connects spawn to every walkable tile of a generated map', () => {
    const map = generateCityMap(new Rng(5), CITY_BLOCK_MAP);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (isWalkable(map, x, y)) expect(findPath(map, map.spawn, { x, y })).not.toBeNull();
      }
    }
  });
});
