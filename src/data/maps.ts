/** Parameters for the procedural city-block generator (src/sim/mapgen.ts). */
export interface CityMapConfig {
  width: number;
  height: number;
  /** Number of city blocks across and down. */
  blockCols: number;
  blockRows: number;
  streetWidth: number;
  /** Max random shift of street positions, in tiles. */
  streetJitter: number;
  /** Chance that a lot gets a building (otherwise it stays an open yard). */
  buildingChance: number;
  /** Inclusive range of doors per building. */
  doors: [number, number];
  /** Inclusive range of windows per building (outer walls; never on corners or next to doors). */
  windows: [number, number];
  /** Chance of an interior partition wall when the building is wide enough. */
  partitionChance: number;
  /** Inclusive range of wrecked cars on streets (each 2 tiles of cover). */
  cars: [number, number];
  /** Inclusive range of single-tile barriers (concrete blocks, dumpsters). */
  barriers: [number, number];
  /** No cover objects within this many tiles of the squad spawn. */
  spawnClearRadius: number;
  /** Spawn on the street nearest the map center instead of the left edge (final hold mission). */
  spawnAtCenter?: boolean;
}

export const CITY_BLOCK_MAP: CityMapConfig = {
  width: 30,
  height: 20,
  blockCols: 3,
  blockRows: 2,
  streetWidth: 3,
  streetJitter: 1,
  buildingChance: 0.85,
  doors: [1, 2],
  windows: [1, 3],
  partitionChance: 0.6,
  cars: [4, 6],
  barriers: [5, 8],
  spawnClearRadius: 3,
};

/** A bigger district: 4x3 blocks. */
export const DISTRICT_MAP: CityMapConfig = {
  ...CITY_BLOCK_MAP,
  width: 48,
  height: 32,
  blockCols: 4,
  blockRows: 3,
  cars: [9, 13],
  barriers: [10, 15],
};

/** Final hold: district-sized, squad starts on the central street where the transport lands. */
export const FINAL_MAP: CityMapConfig = { ...DISTRICT_MAP, spawnAtCenter: true, spawnClearRadius: 4 };
