import type { CityMapConfig } from '../data/maps';
import { getRole } from '../data/roles';
import type { SoldierDef } from '../data/soldiers';
import { type GridMap, nearestWalkableTiles } from './map';
import { generateCityMap } from './mapgen';
import { Rng } from './rng';
import { tileCenter } from './types';
import type { Unit } from './unit';

/** Complete simulation state. Plain data plus the RNG, so it can be compared and saved. */
export interface World {
  seed: number;
  tick: number;
  map: GridMap;
  units: Unit[];
  rng: Rng;
}

export function createWorld(seed: number, mapConfig: CityMapConfig, squad: readonly SoldierDef[]): World {
  const rng = new Rng(seed);
  const map = generateCityMap(rng, mapConfig);
  const spots = nearestWalkableTiles(map, map.spawn, squad.length);
  const units: Unit[] = squad.map((soldier, i) => {
    const role = getRole(soldier.roleId);
    return {
      id: i + 1,
      soldierId: soldier.id,
      roleId: soldier.roleId,
      hp: role.maxHp,
      moveSpeed: role.moveSpeed,
      pos: tileCenter(spots[i] ?? map.spawn),
      path: [],
      moveTarget: null,
      stance: 'normal',
    };
  });
  return { seed, tick: 0, map, units, rng };
}

export function findUnit(world: World, id: number): Unit | undefined {
  return world.units.find((u) => u.id === id);
}

/** Deterministic snapshot of everything that matters, for tests and debugging. */
export function snapshot(world: World): string {
  return JSON.stringify({ tick: world.tick, rng: world.rng.state, units: world.units, tiles: world.map.tiles });
}
