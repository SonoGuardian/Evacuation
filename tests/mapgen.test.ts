import { describe, expect, it } from 'vitest';
import { CITY_BLOCK_MAP, DISTRICT_MAP, FINAL_MAP } from '../src/data/maps';
import { FIRST_MISSION, DISTRICT_MISSION } from '../src/data/missions';
import { OBJECTIVE_PLACEMENT } from '../src/data/objectives';
import { STREET, TILE, countReachable, countWalkable, isWalkable } from '../src/sim/map';
import { generateCityMap } from '../src/sim/mapgen';
import { pathDistances } from '../src/sim/pathfinding';
import { Rng } from '../src/sim/rng';
import { createWorld } from '../src/sim/world';
import { STARTING_SQUAD } from '../src/data/soldiers';

const SIZES = [
  ['block', CITY_BLOCK_MAP],
  ['district', DISTRICT_MAP],
  ['final', FINAL_MAP],
] as const;

describe('city map generator (8b)', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    expect(generateCityMap(new Rng(99), DISTRICT_MAP)).toEqual(generateCityMap(new Rng(99), DISTRICT_MAP));
    expect(generateCityMap(new Rng(1), CITY_BLOCK_MAP).tiles).not.toEqual(generateCityMap(new Rng(2), CITY_BLOCK_MAP).tiles);
  });

  for (const [name, cfg] of SIZES) {
    it(`${name}: 50 seeds are fully connected (doors passable), sized, with streets of both classes`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        const map = generateCityMap(new Rng(seed), cfg);
        expect(map.width).toBe(cfg.width);
        expect(map.height).toBe(cfg.height);
        expect(isWalkable(map, map.spawn.x, map.spawn.y)).toBe(true);
        expect(countReachable(map, map.spawn)).toBe(countWalkable(map));
        expect(map.streetClass).toContain(STREET.Main);
        expect(map.streetClass).toContain(STREET.Alley);
        for (const kind of [TILE.Floor, TILE.Wall, TILE.Door, TILE.Cover, TILE.Window]) expect(map.tiles).toContain(kind);
        expect(map.buildings.filter((b) => b.through).length).toBeGreaterThanOrEqual(cfg.minThroughBuildings);
        // Building ids are consistent with the building list.
        map.buildings.forEach((b, i) => expect(b.id).toBe(i));
        expect(map.buildingCount).toBe(map.buildings.length);
      }
    });
  }

  it('composition: mostly small buildings, some medium, 1-3 special in a district; specials away from spawn', () => {
    const count = { small: 0, medium: 0, large: 0 };
    for (let seed = 1; seed <= 50; seed++) {
      const map = generateCityMap(new Rng(seed), DISTRICT_MAP);
      const large = map.buildings.filter((b) => b.sizeClass === 'large');
      expect(large.length).toBeGreaterThanOrEqual(1);
      expect(large.length).toBeLessThanOrEqual(3);
      for (const b of large) {
        expect(Math.hypot(b.x + b.w / 2 - map.spawn.x, b.y + b.h / 2 - map.spawn.y)).toBeGreaterThanOrEqual(DISTRICT_MAP.specialMinSpawnDistance - 4);
      }
      for (const b of map.buildings) count[b.sizeClass]++;
    }
    const total = count.small + count.medium + count.large;
    expect(count.small / total).toBeGreaterThan(0.5);
    expect(count.medium / total).toBeGreaterThan(0.05);
    expect(count.medium / total).toBeLessThan(0.3);
  });

  it('not every lot has a building: open lots (parking, park, rubble) appear', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) for (const p of generateCityMap(new Rng(seed), DISTRICT_MAP).props) kinds.add(p.kind);
    for (const k of ['car', 'tree', 'rubble', 'furniture']) expect(kinds).toContain(k);
  });

  for (const mission of [FIRST_MISSION, DISTRICT_MISSION]) {
    it(`${mission.id}: extraction is at least minRouteFraction of the diagonal away on foot (50 seeds)`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        const world = createWorld(seed, mission, STARTING_SQUAD);
        const { map, objective } = world;
        if (!objective.zone) continue;
        const d = pathDistances(map, map.spawn)[objective.zone.y * map.width + objective.zone.x];
        expect(d).toBeGreaterThanOrEqual(OBJECTIVE_PLACEMENT.minRouteFraction * Math.hypot(map.width, map.height));
      }
    });
  }
});
