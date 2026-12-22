import type { TilePos } from './types';

/** What occupies a tile. Drives movement and (later) line of sight and cover. */
export const TILE = {
  Floor: 0,
  Wall: 1,
  Door: 2,
  /** Low obstacle (car, barrier). Blocks movement; will give cover in combat. */
  Cover: 3,
  /** Blocks movement, never blocks sight or shooting; counts as cover for the hit roll. */
  Window: 4,
} as const;
export type TileType = (typeof TILE)[keyof typeof TILE];

/** Purely cosmetic ground type, so the renderer can tell streets from interiors. */
export const SURFACE = {
  Street: 0,
  Sidewalk: 1,
  Interior: 2,
} as const;
export type SurfaceType = (typeof SURFACE)[keyof typeof SURFACE];

/** Street class per tile (0 = not a street). Main roads are wide and loud; alleys narrow and quiet. */
export const STREET = { None: 0, Main: 1, Alley: 2 } as const;
export type StreetClass = (typeof STREET)[keyof typeof STREET];

/** Cosmetic grouping of cover tiles into objects, so the renderer can draw a car as one shape. */
export interface MapProp {
  kind: 'car' | 'barrier' | 'furniture' | 'pump' | 'tree' | 'rubble' | 'dumpster';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GridMap {
  width: number;
  height: number;
  tiles: TileType[];
  surface: SurfaceType[];
  props: MapProp[];
  /** Where the squad starts. */
  spawn: TilePos;
  /** Door state per tile (1 = open). Only meaningful on Door tiles; doors start closed. */
  doorOpen: number[];
  /** Building id per tile (-1 = outside); every tile of a building footprint carries it. */
  buildingId: number[];
  /** Number of buildings (ids are 0..buildingCount-1). */
  buildingCount: number;
  /** One entry per building id. */
  buildings: BuildingInfo[];
  /** Blueprint markers (loot slots, zombie spawns, sleepers, interest points). */
  markers: MapMarker[];
  /** Street class per tile (see STREET). */
  streetClass: number[];
}

export interface BuildingInfo {
  id: number;
  /** Blueprint id. */
  type: string;
  sizeClass: 'small' | 'medium' | 'large';
  x: number;
  y: number;
  w: number;
  h: number;
  roof: boolean;
  /** Entrances on two opposite sides. */
  through: boolean;
  lootTable: string;
}

export interface MapMarker {
  kind: 'loot' | 'zombie' | 'sleeper' | 'object';
  x: number;
  y: number;
  buildingId: number;
}

export function createMap(width: number, height: number): GridMap {
  const n = width * height;
  return {
    width,
    height,
    tiles: new Array<TileType>(n).fill(TILE.Floor),
    surface: new Array<SurfaceType>(n).fill(SURFACE.Street),
    props: [],
    spawn: { x: 0, y: 0 },
    doorOpen: new Array<number>(n).fill(0),
    buildingId: new Array<number>(n).fill(-1),
    buildingCount: 0,
    buildings: [],
    markers: [],
    streetClass: new Array<number>(n).fill(0),
  };
}

export function inBounds(map: GridMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function getTile(map: GridMap, x: number, y: number): TileType {
  return inBounds(map, x, y) ? map.tiles[y * map.width + x] : TILE.Wall;
}

export function setTile(map: GridMap, x: number, y: number, tile: TileType): void {
  if (inBounds(map, x, y)) map.tiles[y * map.width + x] = tile;
}

export function getSurface(map: GridMap, x: number, y: number): SurfaceType {
  return map.surface[y * map.width + x];
}

export function setSurface(map: GridMap, x: number, y: number, s: SurfaceType): void {
  if (inBounds(map, x, y)) map.surface[y * map.width + x] = s;
}

/** A closed door blocks sight like a wall (walking into it opens it). */
export function isDoorClosed(map: GridMap, x: number, y: number): boolean {
  return getTile(map, x, y) === TILE.Door && map.doorOpen[y * map.width + x] === 0;
}

export function setDoorOpen(map: GridMap, x: number, y: number, open: boolean): void {
  if (inBounds(map, x, y)) map.doorOpen[y * map.width + x] = open ? 1 : 0;
}

/** Walls and closed doors block line of sight; windows, cover and open doors do not. */
export function blocksSight(map: GridMap, x: number, y: number): boolean {
  const t = getTile(map, x, y);
  return t === TILE.Wall || (t === TILE.Door && map.doorOpen[y * map.width + x] === 0);
}

/** Building id at a tile, or -1 outside buildings. */
export function buildingAt(map: GridMap, t: TilePos): number {
  return inBounds(map, t.x, t.y) ? map.buildingId[t.y * map.width + t.x] : -1;
}

export function isWalkable(map: GridMap, x: number, y: number): boolean {
  const t = getTile(map, x, y);
  return t === TILE.Floor || t === TILE.Door;
}

const NEIGHBORS4: readonly TilePos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * Breadth-first search over walkable tiles from `start`, returning up to `count` tiles
 * in order of distance, skipping any for which `isFree` returns false.
 * If `start` is blocked (e.g. a wall was clicked) the search begins at the nearest walkable tile.
 * Used for spawn placement and for spreading a group around a move target.
 */
export function nearestWalkableTiles(
  map: GridMap,
  start: TilePos,
  count: number,
  isFree: (t: TilePos) => boolean = () => true,
): TilePos[] {
  const origin = isWalkable(map, start.x, start.y) ? start : nearestWalkable(map, start);
  if (!origin) return [];
  return bfs(map, origin, (t) => isWalkable(map, t.x, t.y), count, isFree);
}

/** Nearest walkable tile to `start`, searching through anything (including walls). */
export function nearestWalkable(map: GridMap, start: TilePos): TilePos | null {
  if (!inBounds(map, start.x, start.y)) return null;
  const found = bfs(map, start, () => true, 1, (t) => isWalkable(map, t.x, t.y));
  return found[0] ?? null;
}

function bfs(
  map: GridMap,
  start: TilePos,
  canExpand: (t: TilePos) => boolean,
  count: number,
  accept: (t: TilePos) => boolean,
): TilePos[] {
  const result: TilePos[] = [];
  const seen = new Uint8Array(map.width * map.height);
  const queue: TilePos[] = [start];
  seen[start.y * map.width + start.x] = 1;
  for (let head = 0; head < queue.length && result.length < count; head++) {
    const cur = queue[head];
    if (accept(cur)) result.push(cur);
    for (const d of NEIGHBORS4) {
      const next = { x: cur.x + d.x, y: cur.y + d.y };
      if (!inBounds(map, next.x, next.y)) continue;
      const idx = next.y * map.width + next.x;
      if (seen[idx] || !canExpand(next)) continue;
      seen[idx] = 1;
      queue.push(next);
    }
  }
  return result;
}

/** Number of walkable tiles reachable from `start` (4-connected). */
export function countReachable(map: GridMap, start: TilePos): number {
  return nearestWalkableTiles(map, start, Number.MAX_SAFE_INTEGER).length;
}

export function countWalkable(map: GridMap): number {
  let n = 0;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWalkable(map, x, y)) n++;
  return n;
}
