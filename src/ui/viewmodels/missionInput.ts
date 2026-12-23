import type { Resources } from '../../data/resources';
import type { ObjectiveType } from '../../data/objectives';
import type { RoleId } from '../../data/roles';
import type { WeaponId } from '../../data/weapons';
import type { TilePos } from '../../sim/types';
import type { PublicReport } from '../../sim/report';
import type { RunState } from '../../sim/run/types';
import type { MissionOutcome } from '../../sim/world';

/** Everything the mission end screen needs, as plain data (built from a world or a fixture). */
export interface MissionEndInput {
  outcome: MissionOutcome;
  objective: ObjectiveType;
  missionName: string;
  seed: number;
  durationSeconds: number;
  /** Total zombies that were on the map (killed + alive at the end). */
  zombiesTotal: number;
  itemRecovered: boolean;
  /** Spare magazines left on the whole squad (dead included) at the end. */
  spareMagsLeft: number;
  soldiers: SoldierInfo[];
  report: PublicReport;
  map: MapInfo | null;
  /** Shelter runs (13g): haul weight carried out / left behind and banked materials. */
  haul?: { carriedKg: number; leftKg: number; banked: Partial<Resources> };
  /** Run mode: the run before and after this mission's result is applied (pure reducer preview). */
  run: { before: RunState; after: RunState } | null;
}

export interface SoldierInfo {
  id: number;
  callsign: string;
  role: RoleId;
  weapon: WeaponId;
  alive: boolean;
}

export interface MapInfo {
  width: number;
  height: number;
  /** Tile kinds, row-major (same as GridMap.tiles). */
  tiles: readonly number[];
  zone: TilePos | null;
  zoneRadius: number;
  /** Objective items (retrieve: the case; collect: all sites) where they ended up. */
  items: TilePos[];
}
