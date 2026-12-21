import type { CityMapConfig } from './maps';
import { CITY_BLOCK_MAP, DISTRICT_MAP } from './maps';
import { CLEAR, type ObjectiveConfig, REACH, RETRIEVE } from './objectives';
import type { ZombieTypeId } from './zombies';

export type MissionId = 'block' | 'district' | 'block-clear';

/** A mission = a map plus what is waiting on it. Names/descriptions are in src/i18n/en.ts. */
export interface MissionConfig {
  id: MissionId;
  map: CityMapConfig;
  /** Zombie groups placed at mission start: inclusive count range per type. */
  zombies: { type: ZombieTypeId; count: [number, number] }[];
  /** Zombies never start closer than this to the squad spawn (tiles). */
  minSpawnDistance: number;
  /** How the mission is won (squad dead is always a loss). */
  objective: ObjectiveConfig;
}

export const FIRST_MISSION: MissionConfig = {
  id: 'block',
  map: CITY_BLOCK_MAP,
  zombies: [
    { type: 'walker', count: [6, 8] },
    { type: 'runner', count: [2, 2] },
  ],
  minSpawnDistance: 11,
  objective: REACH,
};

/** The original City block: kill everything. Kept as an alternate mode and regression target. */
export const BLOCK_CLEAR_MISSION: MissionConfig = { ...FIRST_MISSION, id: 'block-clear', objective: CLEAR };

export const DISTRICT_MISSION: MissionConfig = {
  id: 'district',
  map: DISTRICT_MAP,
  zombies: [
    { type: 'walker', count: [14, 18] },
    { type: 'runner', count: [4, 5] },
  ],
  minSpawnDistance: 13,
  objective: RETRIEVE,
};

/** Shown in the main menu in this order. */
export const MISSIONS: readonly MissionConfig[] = [FIRST_MISSION, DISTRICT_MISSION, BLOCK_CLEAR_MISSION];

export function findMission(id: string): MissionConfig | undefined {
  return MISSIONS.find((m) => m.id === id);
}

/** Same map, nothing on it, kill-all objective (so it never ends). Used by movement tests. */
export const EMPTY_MISSION: MissionConfig = { ...FIRST_MISSION, zombies: [], objective: CLEAR };
