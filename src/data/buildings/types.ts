import type { ZombieTypeId } from '../zombies';

/**
 * Building blueprints (TASK 8b): designer-editable data, one file per building type.
 * Rows use the legend below; a space is outside ground (not part of the building).
 * `floors` is an array so more floors can be added later; only floors.length === 1 is supported now.
 */
export type TileKind = 'wall' | 'floor' | 'door' | 'window' | 'cover' | 'outside';
/** Extra meaning of a floor tile: container slot, zombie spawn, sleeper slot, interest point. */
export type MarkerKind = 'loot' | 'zombie' | 'sleeper' | 'object';

export interface TileSpec {
  tile: TileKind;
  marker?: MarkerKind;
  /** Placed on the lot but not part of the building (no roof, no building id), e.g. fuel pumps. */
  outside?: boolean;
}

export const DEFAULT_LEGEND: Record<string, TileSpec> = {
  '#': { tile: 'wall' },
  '.': { tile: 'floor' },
  D: { tile: 'door' },
  W: { tile: 'window' },
  c: { tile: 'cover' },
  L: { tile: 'floor', marker: 'loot' },
  Z: { tile: 'floor', marker: 'zombie' },
  S: { tile: 'floor', marker: 'sleeper' },
  o: { tile: 'floor', marker: 'object' },
  ' ': { tile: 'outside' },
};

export type SizeClass = 'small' | 'medium' | 'large';

/** Zombies placed inside on generation (used from 8e). `slot` picks which legend markers they use. */
export interface SpawnRule {
  zombie: ZombieTypeId;
  slot: 'zombie' | 'sleeper';
  count: [number, number];
}

export interface Blueprint {
  id: string;
  /** Footprint of floor 0 in tiles (validated against the rows). */
  size: { w: number; h: number };
  floors: string[][];
  /** Extra or overriding legend entries; DEFAULT_LEGEND applies otherwise. */
  legend?: Record<string, TileSpec>;
  tags: string[];
  sizeClass: SizeClass;
  rotations: boolean;
  mirror: boolean;
  /** Doors on the outer edge (validated). */
  entrances: number;
  populations: SpawnRule[];
  /** Loot table id in src/data/loot.ts (8c). */
  lootTable: string;
  /** Has a roof that hides the interior until entered (parking structures don't). */
  roof: boolean;
}
