import type { CityMapConfig } from '../data/maps';
import type { Lot } from './lots';
import { type GridMap, type MapProp, STREET, SURFACE, TILE, countReachable, countWalkable, getTile, isWalkable } from './map';
import type { Rng } from './rng';

const ATTEMPTS = 30;

/** Dress an open lot: parking lot (rows of cars), park (trees), rubble (clutter) or nothing. */
export function placeOpenLotProps(map: GridMap, rng: Rng, cfg: CityMapConfig, lot: Lot): void {
  const inner = { x: lot.x + 1, y: lot.y + 1, w: lot.w - 2, h: lot.h - 2 };
  if (inner.w < 2 || inner.h < 2) return;
  if (lot.kind === 'parkingLot') {
    for (let y = inner.y; y < inner.y + inner.h; y++) for (let x = inner.x; x < inner.x + inner.w; x++) map.surface[y * map.width + x] = SURFACE.Street;
    // Rows of parked cars with an aisle between rows.
    for (let y = inner.y; y < inner.y + inner.h - 1; y += 3) {
      for (let x = inner.x; x + 1 < inner.x + inner.w; x += 2) {
        if (rng.chance(0.55)) tryPlace(map, cfg, { kind: 'car', x, y, w: 1, h: 2 });
      }
    }
  } else if (lot.kind === 'park' || lot.kind === 'rubble') {
    const perTile = lot.kind === 'park' ? 1 / 12 : 1 / 6;
    const n = Math.round(inner.w * inner.h * perTile);
    for (let i = 0; i < n; i++) {
      const x = rng.int(inner.x, inner.x + inner.w - 1);
      const y = rng.int(inner.y, inner.y + inner.h - 1);
      tryPlace(map, cfg, { kind: lot.kind === 'park' ? 'tree' : 'rubble', x, y, w: 1, h: 1 });
    }
  }
}

/**
 * Wrecked cars and barriers on streets. Main roads get more cars, as partial blockages across the
 * road (never the full width); alleys get a few. Barriers go on streets and sidewalks.
 */
export function placeStreetCover(map: GridMap, rng: Rng, cfg: CityMapConfig): void {
  const main: number[] = [];
  const alley: number[] = [];
  const open: number[] = [];
  map.streetClass.forEach((c, i) => {
    if (c === STREET.Main) main.push(i);
    else if (c === STREET.Alley) alley.push(i);
    if (map.tiles[i] === TILE.Floor && map.buildingId[i] < 0 && map.surface[i] !== SURFACE.Interior) open.push(i);
  });
  const pick = (list: number[]) => list[rng.int(0, list.length - 1)];
  const nMain = Math.round((main.length * cfg.carsPer100.main) / 100);
  for (let i = 0; i < nMain && main.length; i++) {
    for (let a = 0; a < ATTEMPTS; a++) {
      const t = pick(main);
      const x = t % map.width;
      const y = Math.floor(t / map.width);
      const across = streetRunsVertically(map, x, y) ? { w: 2, h: 1 } : { w: 1, h: 2 };
      if (!tryPlace(map, cfg, { kind: 'car', x, y, ...across })) continue;
      // Half the time a barrier next to it narrows the gap further (one tile always stays open).
      if (rng.chance(0.5)) {
        const bx = across.w === 2 ? x + 2 : x;
        const by = across.w === 2 ? y : y + 2;
        if (map.streetClass[by * map.width + bx] === STREET.Main && !fullWidth(map, bx, by, across.w === 2)) {
          tryPlace(map, cfg, { kind: 'barrier', x: bx, y: by, w: 1, h: 1 });
        }
      }
      break;
    }
  }
  const nAlley = Math.round((alley.length * cfg.carsPer100.alley) / 100);
  for (let i = 0; i < nAlley && alley.length; i++) {
    for (let a = 0; a < ATTEMPTS; a++) {
      const t = pick(alley);
      const vertical = rng.chance(0.5);
      if (tryPlace(map, cfg, { kind: 'car', x: t % map.width, y: Math.floor(t / map.width), w: vertical ? 1 : 2, h: vertical ? 2 : 1 })) break;
    }
  }
  const nBarriers = Math.round((open.length * cfg.barriersPer100) / 100);
  for (let i = 0; i < nBarriers && open.length; i++) {
    for (let a = 0; a < ATTEMPTS; a++) {
      const t = pick(open);
      if (tryPlace(map, cfg, { kind: 'barrier', x: t % map.width, y: Math.floor(t / map.width), w: 1, h: 1 })) break;
    }
  }
}

/** A street runs vertically here if it extends further up/down than left/right. */
function streetRunsVertically(map: GridMap, x: number, y: number): boolean {
  const run = (dx: number, dy: number) => {
    let n = 0;
    for (let k = 1; k <= 6; k++) {
      const cx = x + dx * k;
      const cy = y + dy * k;
      if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height || map.streetClass[cy * map.width + cx] !== STREET.Main) break;
      n++;
    }
    return n;
  };
  return run(0, 1) + run(0, -1) > run(1, 0) + run(-1, 0);
}

/** Would blocking (x, y) leave no open main-road tile across the street at this point? */
function fullWidth(map: GridMap, x: number, y: number, horizontalAcross: boolean): boolean {
  const cells: number[] = [];
  for (let k = -6; k <= 6; k++) {
    const cx = horizontalAcross ? x + k : x;
    const cy = horizontalAcross ? y : y + k;
    if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) continue;
    if (map.streetClass[cy * map.width + cx] === STREET.Main) cells.push(cy * map.width + cx);
  }
  const free = cells.filter((i) => map.tiles[i] === TILE.Floor && i !== y * map.width + x);
  return free.length === 0;
}

/** Place a cover prop if all its tiles are open outdoor floor away from spawn and the map stays connected. */
export function tryPlace(map: GridMap, cfg: CityMapConfig, p: MapProp): boolean {
  const s = map.spawn;
  for (let y = p.y; y < p.y + p.h; y++) {
    for (let x = p.x; x < p.x + p.w; x++) {
      if (x >= map.width || y >= map.height || getTile(map, x, y) !== TILE.Floor) return false;
      if (map.buildingId[y * map.width + x] >= 0) return false;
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

function setRect(map: GridMap, r: { x: number; y: number; w: number; h: number }, tile: number): void {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) map.tiles[y * map.width + x] = tile as GridMap['tiles'][number];
}
