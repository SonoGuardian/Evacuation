/**
 * Parameters for the procedural city generator (src/sim/mapgen.ts). Sizes in tiles.
 * Streets split the map into blocks; blocks become lots (some split, some merged across an alley);
 * lots get a blueprint building or an open use (parking lot, park, rubble, empty).
 */
export type LotKind = 'building' | 'parkingLot' | 'park' | 'rubble' | 'empty';

export interface CityMapConfig {
  width: number;
  height: number;
  /** Number of city blocks across and down. */
  blockCols: number;
  blockRows: number;
  /** Main roads are wide; alleys are narrow. The entry street on the left edge is always main. */
  mainStreetWidth: number;
  alleyWidth: number;
  /** How many inner streets (not the entry street) are main roads. */
  innerMainStreets: { vertical: number; horizontal: number };
  /** Max random shift of street positions, in tiles. */
  streetJitter: number;
  /** A block whose long side fits two lots of `minLotSize` is split with this chance (1-tile walkway). */
  lotSplitChance: number;
  minLotSize: number;
  /** Weights of what a non-special lot becomes. */
  lotKinds: Record<LotKind, number>;
  /** Chance that a block (not special) holds one medium building instead of being split into small lots. */
  mediumShare: number;
  /** Inclusive range of large/special buildings (each takes two blocks merged across an alley). */
  specialBuildings: [number, number];
  /** Special buildings keep at least this distance (tiles) from the squad spawn. */
  specialMinSpawnDistance: number;
  /** At least this many buildings have entrances on two opposite sides (shortcuts). */
  minThroughBuildings: number;
  /** Wrecked cars per 100 street tiles, by street class. Main roads get partial blockages. */
  carsPer100: { main: number; alley: number };
  /** Single-tile barriers per 100 street/sidewalk tiles. */
  barriersPer100: number;
  /** No cover objects within this many tiles of the squad spawn. */
  spawnClearRadius: number;
  /** Spawn on the street nearest the map center instead of the left edge (final hold mission). */
  spawnAtCenter?: boolean;
}

const BASE: Omit<CityMapConfig, 'width' | 'height' | 'blockCols' | 'blockRows' | 'innerMainStreets' | 'specialBuildings'> = {
  mainStreetWidth: 4,
  alleyWidth: 2,
  streetJitter: 1,
  lotSplitChance: 0.7,
  minLotSize: 9,
  lotKinds: { building: 0.7, parkingLot: 0.08, park: 0.08, rubble: 0.08, empty: 0.06 },
  mediumShare: 0.2,
  specialMinSpawnDistance: 14,
  minThroughBuildings: 2,
  carsPer100: { main: 3, alley: 0.6 },
  barriersPer100: 1.2,
  spawnClearRadius: 3,
};

/** City block mission: 3x2 blocks. */
export const CITY_BLOCK_MAP: CityMapConfig = {
  ...BASE,
  width: 40,
  height: 28,
  blockCols: 3,
  blockRows: 2,
  innerMainStreets: { vertical: 0, horizontal: 1 },
  specialBuildings: [0, 1],
};

/** District mission: 3x3 large blocks (each splits into two lots or holds one bigger building). */
export const DISTRICT_MAP: CityMapConfig = {
  ...BASE,
  width: 72,
  height: 48,
  blockCols: 3,
  blockRows: 3,
  innerMainStreets: { vertical: 1, horizontal: 1 },
  specialBuildings: [2, 3],
};

/** Final hold: squad starts on the central street where the transport lands. */
export const FINAL_MAP: CityMapConfig = {
  ...BASE,
  width: 56,
  height: 40,
  blockCols: 3,
  blockRows: 3,
  innerMainStreets: { vertical: 1, horizontal: 1 },
  specialBuildings: [1, 2],
  spawnAtCenter: true,
  spawnClearRadius: 4,
};
