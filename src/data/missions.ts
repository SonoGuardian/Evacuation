import type { CityMapConfig } from './maps';
import { CITY_BLOCK_MAP } from './maps';
import type { ZombieTypeId } from './zombies';

/** A mission = a map plus what is waiting on it. */
export interface MissionConfig {
  map: CityMapConfig;
  /** Zombie groups placed at mission start: inclusive count range per type. */
  zombies: { type: ZombieTypeId; count: [number, number] }[];
  /** Zombies never start closer than this to the squad spawn (tiles). */
  minSpawnDistance: number;
}

export const FIRST_MISSION: MissionConfig = {
  map: CITY_BLOCK_MAP,
  zombies: [{ type: 'walker', count: [6, 8] }],
  minSpawnDistance: 11,
};

/** Same map, nothing on it. Used by movement tests. */
export const EMPTY_MISSION: MissionConfig = { ...FIRST_MISSION, zombies: [] };
