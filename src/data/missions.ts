import { PRESSURE, type PressureConfig } from './pressure';
import type { CityMapConfig } from './maps';
import { CITY_BLOCK_MAP, DISTRICT_MAP, FINAL_MAP } from './maps';
import { FINAL } from './finalMission';
import { CLEAR, COLLECT, HOLD, type ObjectiveConfig, REACH, RETRIEVE } from './objectives';
import { POPULATION } from './population';
import type { ZombieTypeId } from './zombies';

export type MissionId = 'block' | 'district' | 'district-retrieve' | 'block-clear' | 'final';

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
  /**
   * Chance that a container's rolled loot is really there (TASK 8c). Bigger maps have more containers,
   * so a lower fill keeps a full sweep near `RUN` tuning (about 2.5x the end reward).
   */
  lootFill: number;
  /** Reinforcement groups from the map edge over time (TASK 8g); null = none. */
  pressure: PressureConfig | null;
}

/** Count band for a zombie type on a map: density per 100 tiles x area, +- countSpread (TASK 8e). */
export function densityBand(map: CityMapConfig, type: ZombieTypeId): [number, number] {
  const mean = (POPULATION.densityPer100[type] * map.width * map.height) / 100;
  return [Math.round(mean * (1 - POPULATION.countSpread)), Math.round(mean * (1 + POPULATION.countSpread))];
}

export const FIRST_MISSION: MissionConfig = {
  id: 'block',
  map: CITY_BLOCK_MAP,
  zombies: [
    { type: 'walker', count: densityBand(CITY_BLOCK_MAP, 'walker') },
    { type: 'runner', count: densityBand(CITY_BLOCK_MAP, 'runner') },
  ],
  minSpawnDistance: 11,
  lootFill: 0.55,
  pressure: PRESSURE.block,
  objective: REACH,
};

/** The original City block: kill everything. Kept as an alternate mode and regression target. */
export const BLOCK_CLEAR_MISSION: MissionConfig = { ...FIRST_MISSION, id: 'block-clear', objective: CLEAR, pressure: null };

export const DISTRICT_MISSION: MissionConfig = {
  id: 'district',
  map: DISTRICT_MAP,
  zombies: [
    { type: 'walker', count: densityBand(DISTRICT_MAP, 'walker') },
    { type: 'runner', count: densityBand(DISTRICT_MAP, 'runner') },
  ],
  minSpawnDistance: 13,
  lootFill: 0.35,
  pressure: PRESSURE.district,
  objective: COLLECT,
};

export const DISTRICT_RETRIEVE_MISSION: MissionConfig = { ...DISTRICT_MISSION, id: 'district-retrieve', objective: RETRIEVE };

/** Run finale: hold the evacuation point in the center against waves. Not in the menu list. */
export const FINAL_MISSION: MissionConfig = {
  id: 'final',
  map: FINAL_MAP,
  zombies: [
    { type: 'walker', count: [FINAL.sleepers.walker, FINAL.sleepers.walker] },
    { type: 'runner', count: [FINAL.sleepers.runner, FINAL.sleepers.runner] },
  ],
  minSpawnDistance: FINAL.sleeperMinDistance,
  lootFill: 0.3,
  pressure: null,
  objective: HOLD,
};

/** Shown in the main menu in this order. */
export const MISSIONS: readonly MissionConfig[] = [FIRST_MISSION, DISTRICT_MISSION, DISTRICT_RETRIEVE_MISSION, BLOCK_CLEAR_MISSION];

/** Menu missions plus the final (reachable with ?mission=final for testing). */
export function findMission(id: string): MissionConfig | undefined {
  return [...MISSIONS, FINAL_MISSION].find((m) => m.id === id);
}

/** Same map, nothing on it, kill-all objective (so it never ends). Used by movement tests. */
export const EMPTY_MISSION: MissionConfig = { ...FIRST_MISSION, zombies: [], objective: CLEAR, pressure: null };
