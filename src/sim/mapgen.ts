import type { CityMapConfig } from '../data/maps';
import {
  type GridMap,
  type MapProp,
  SURFACE,
  TILE,
  countReachable,
  countWalkable,
  createMap,
  getSurface,
  getTile,
  isWalkable,
  setSurface,
  setTile,
} from './map';
import type { Rng } from './rng';
import type { TilePos } from './types';

interface Range {
  start: number;
  end: number; // exclusive
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Generate a small city district: a grid of blocks separated by streets, each block a lot
 * with a sidewalk ring and usually one building (walls, doors, maybe a partition wall),
 * plus wrecked cars and barriers as cover. Every walkable tile is reachable from spawn.
 */
export function generateCityMap(rng: Rng, cfg: CityMapConfig): GridMap {
  const map = createMap(cfg.width, cfg.height);
  // A street runs along the left edge (squad entry); the other edges are lots up to the border.
  const cols = splitAxis(rng, cfg.width, cfg.blockCols, cfg.streetWidth, cfg.streetJitter, true);
  const rows = splitAxis(rng, cfg.height, cfg.blockRows, cfg.streetWidth, cfg.streetJitter, false);
  map.spawn = { x: 1, y: Math.floor(cfg.height / 2) };

  for (const c of cols) {
    for (const r of rows) {
      buildLot(map, rng, cfg, { x: c.start, y: r.start, w: c.end - c.start, h: r.end - r.start });
    }
  }
  if (cfg.spawnAtCenter) map.spawn = centralStreet(map) ?? map.spawn;
  placeCover(map, rng, cfg);
  return map;
}

/** The street tile nearest the map center (ties: row-major first), or null if there is none. */
function centralStreet(map: GridMap): TilePos | null {
  const cx = map.width / 2;
  const cy = map.height / 2;
  let best: TilePos | null = null;
  let bestD = Infinity;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (getSurface(map, x, y) !== SURFACE.Street || !isWalkable(map, x, y)) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < bestD) {
        best = { x, y };
        bestD = d;
      }
    }
  }
  return best;
}

/** Split an axis into `count` block ranges separated by streets. */
function splitAxis(
  rng: Rng,
  length: number,
  count: number,
  streetWidth: number,
  jitter: number,
  leadingStreet: boolean,
): Range[] {
  const streets = count - 1 + (leadingStreet ? 1 : 0);
  const free = length - streets * streetWidth;
  const sizes: number[] = [];
  for (let i = 0; i < count; i++) sizes.push(Math.floor(free / count) + (i < free % count ? 1 : 0));
  // Jitter: move tiles between neighbouring blocks so streets are not perfectly regular.
  for (let i = 0; i < count - 1; i++) {
    const shift = rng.int(-jitter, jitter);
    sizes[i] += shift;
    sizes[i + 1] -= shift;
  }
  const ranges: Range[] = [];
  let pos = leadingStreet ? streetWidth : 0;
  for (const size of sizes) {
    ranges.push({ start: pos, end: pos + size });
    pos += size + streetWidth;
  }
  return ranges;
}

function buildLot(map: GridMap, rng: Rng, cfg: CityMapConfig, lot: Rect): void {
  fillSurface(map, lot, SURFACE.Sidewalk);
  // Building footprint: lot minus a 1-tile sidewalk ring, sometimes inset a bit more.
  const b: Rect = { x: lot.x + 1, y: lot.y + 1, w: lot.w - 2, h: lot.h - 2 };
  if (b.w >= 6 && rng.chance(0.5)) {
    const cut = 1;
    if (rng.chance(0.5)) b.x += cut;
    b.w -= cut;
  }
  if (b.h >= 6 && rng.chance(0.5)) {
    if (rng.chance(0.5)) b.y += 1;
    b.h -= 1;
  }
  if (b.w < 4 || b.h < 4 || !rng.chance(cfg.buildingChance)) return;

  const id = map.buildingCount++;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      const edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
      setTile(map, x, y, edge ? TILE.Wall : TILE.Floor);
      setSurface(map, x, y, SURFACE.Interior);
      map.buildingId[y * map.width + x] = id;
    }
  }
  const doorCount = rng.int(cfg.doors[0], cfg.doors[1]);
  const usedSides = new Set<number>();
  for (let i = 0; i < doorCount; i++) {
    let side = rng.int(0, 3);
    if (usedSides.has(side)) side = (side + 2) % 4;
    usedSides.add(side);
    placeDoor(map, rng, b, side);
  }
  maybePartition(map, rng, cfg, b);
  placeWindows(map, rng, cfg, b);
}

/** Windows on outer walls: not on corners, not next to a door, with floor inside and no wall outside. */
function placeWindows(map: GridMap, rng: Rng, cfg: CityMapConfig, b: Rect): void {
  const count = rng.int(cfg.windows[0], cfg.windows[1]);
  for (let i = 0, tries = 0; i < count && tries < 30; tries++) {
    const side = rng.int(0, 3);
    const horizontal = side === 0 || side === 2;
    const x = horizontal ? rng.int(b.x + 1, b.x + b.w - 2) : side === 3 ? b.x : b.x + b.w - 1;
    const y = horizontal ? (side === 0 ? b.y : b.y + b.h - 1) : rng.int(b.y + 1, b.y + b.h - 2);
    const inward = horizontal ? { x, y: side === 0 ? y + 1 : y - 1 } : { x: side === 3 ? x + 1 : x - 1, y };
    const outward = { x: 2 * x - inward.x, y: 2 * y - inward.y };
    const along = horizontal ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
    if (getTile(map, x, y) !== TILE.Wall || getTile(map, inward.x, inward.y) !== TILE.Floor) continue;
    if (getTile(map, outward.x, outward.y) === TILE.Wall) continue;
    if (along.some((p) => getTile(map, p.x, p.y) !== TILE.Wall)) continue;
    setTile(map, x, y, TILE.Window);
    i++;
  }
}

/** Put a door on one side of a building (0 top, 1 right, 2 bottom, 3 left), never on a corner. */
function placeDoor(map: GridMap, rng: Rng, b: Rect, side: number): void {
  if (side === 0 || side === 2) {
    const x = rng.int(b.x + 1, b.x + b.w - 2);
    setTile(map, x, side === 0 ? b.y : b.y + b.h - 1, TILE.Door);
  } else {
    const y = rng.int(b.y + 1, b.y + b.h - 2);
    setTile(map, side === 3 ? b.x : b.x + b.w - 1, y, TILE.Door);
  }
}

/** Split a wide building with an inner wall that has a doorway. */
function maybePartition(map: GridMap, rng: Rng, cfg: CityMapConfig, b: Rect): void {
  if (!rng.chance(cfg.partitionChance)) return;
  const vertical = b.w >= b.h;
  const span = vertical ? b.w : b.h;
  if (span < 7) return;
  const at = rng.int(3, span - 4);
  if (vertical) {
    const x = b.x + at;
    if (getTile(map, x, b.y) === TILE.Door || getTile(map, x, b.y + b.h - 1) === TILE.Door) return;
    for (let y = b.y + 1; y < b.y + b.h - 1; y++) setTile(map, x, y, TILE.Wall);
    setTile(map, x, rng.int(b.y + 1, b.y + b.h - 2), TILE.Door);
  } else {
    const y = b.y + at;
    if (getTile(map, b.x, y) === TILE.Door || getTile(map, b.x + b.w - 1, y) === TILE.Door) return;
    for (let x = b.x + 1; x < b.x + b.w - 1; x++) setTile(map, x, y, TILE.Wall);
    setTile(map, rng.int(b.x + 1, b.x + b.w - 2), y, TILE.Door);
  }
}

function placeCover(map: GridMap, rng: Rng, cfg: CityMapConfig): void {
  // A partition door could make a room unreachable only if it failed to place; doors always place,
  // but we still verify connectivity for every cover object we add.
  const cars = rng.int(cfg.cars[0], cfg.cars[1]);
  const barriers = rng.int(cfg.barriers[0], cfg.barriers[1]);
  const attempts = 40;
  for (let i = 0; i < cars; i++) {
    for (let a = 0; a < attempts; a++) {
      const horizontal = rng.chance(0.5);
      const prop: MapProp = {
        kind: 'car',
        x: rng.int(0, map.width - 1),
        y: rng.int(0, map.height - 1),
        w: horizontal ? 2 : 1,
        h: horizontal ? 1 : 2,
      };
      if (tryPlace(map, cfg, prop, SURFACE.Street)) break;
    }
  }
  for (let i = 0; i < barriers; i++) {
    for (let a = 0; a < attempts; a++) {
      const prop: MapProp = { kind: 'barrier', x: rng.int(0, map.width - 1), y: rng.int(0, map.height - 1), w: 1, h: 1 };
      const surface = rng.chance(0.5) ? SURFACE.Street : SURFACE.Sidewalk;
      if (tryPlace(map, cfg, prop, surface)) break;
    }
  }
}

/** Place a cover prop if all its tiles are open floor of the given surface and the map stays connected. */
function tryPlace(map: GridMap, cfg: CityMapConfig, p: MapProp, surface: number): boolean {
  const s = map.spawn;
  for (let y = p.y; y < p.y + p.h; y++) {
    for (let x = p.x; x < p.x + p.w; x++) {
      if (getTile(map, x, y) !== TILE.Floor || x >= map.width || y >= map.height) return false;
      if (getSurface(map, x, y) !== surface) return false;
      if (Math.abs(x - s.x) <= cfg.spawnClearRadius && Math.abs(y - s.y) <= cfg.spawnClearRadius) return false;
    }
  }
  setRect(map, p, TILE.Cover);
  if (!isWalkable(map, s.x, s.y) || countReachable(map, s) !== countWalkable(map)) {
    setRect(map, p, TILE.Floor);
    return false;
  }
  map.props.push(p);
  return true;
}

function setRect(map: GridMap, r: Rect, tile: (typeof TILE)[keyof typeof TILE]): void {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) setTile(map, x, y, tile);
}

function fillSurface(map: GridMap, r: Rect, s: (typeof SURFACE)[keyof typeof SURFACE]): void {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) setSurface(map, x, y, s);
}
