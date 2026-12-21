import { describe, expect, it } from 'vitest';
import { CITY_BLOCK_MAP } from '../src/data/maps';
import { TILE, countReachable, countWalkable, isWalkable } from '../src/sim/map';
import { generateCityMap } from '../src/sim/mapgen';
import { Rng } from '../src/sim/rng';

describe('city map generator', () => {
  it('is deterministic for a seed', () => {
    const a = generateCityMap(new Rng(99), CITY_BLOCK_MAP);
    const b = generateCityMap(new Rng(99), CITY_BLOCK_MAP);
    expect(a).toEqual(b);
  });

  it('differs between seeds', () => {
    const a = generateCityMap(new Rng(1), CITY_BLOCK_MAP);
    const b = generateCityMap(new Rng(2), CITY_BLOCK_MAP);
    expect(a.tiles).not.toEqual(b.tiles);
  });

  for (let seed = 1; seed <= 30; seed++) {
    it(`seed ${seed}: has the configured size, all tile kinds, and is fully connected`, () => {
      const map = generateCityMap(new Rng(seed), CITY_BLOCK_MAP);
      expect(map.width).toBe(CITY_BLOCK_MAP.width);
      expect(map.height).toBe(CITY_BLOCK_MAP.height);
      expect(isWalkable(map, map.spawn.x, map.spawn.y)).toBe(true);
      for (const kind of [TILE.Floor, TILE.Wall, TILE.Door, TILE.Cover]) {
        expect(map.tiles).toContain(kind);
      }
      expect(countReachable(map, map.spawn)).toBe(countWalkable(map));
    });
  }
});
