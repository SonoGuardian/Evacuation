import { BLUEPRINTS } from '../data/buildings';
import type { CityMapConfig } from '../data/maps';
import { type GridMap, STREET, SURFACE, createMap, isWalkable } from './map';
import { placeOpenLotProps, placeStreetCover } from './mapCover';
import { placeDumpsters } from './mapDumpsters';
import { ensureThroughBuildings, planLots } from './lots';
import type { Rng } from './rng';
import { placeBuilding } from './stamp';
import type { TilePos } from './types';

export interface Range {
  start: number;
  end: number; // exclusive
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A street strip between two block ranges (or the entry street on the left edge). */
export interface StreetSpan extends Range {
  main: boolean;
}

/**
 * Generate a city district (TASK 8b): main roads and alleys split the map into blocks; blocks
 * become lots (split by a walkway, or two merged across an alley for a large building); lots get a
 * blueprint building or an open use; streets get wrecked cars (denser and partly blocking on main
 * roads). Every walkable tile is reachable from spawn (doors count as passable).
 */
export function generateCityMap(rng: Rng, cfg: CityMapConfig): GridMap {
  const map = createMap(cfg.width, cfg.height);
  const vStreets = streetSpans(rng, cfg, cfg.blockCols, cfg.innerMainStreets.vertical, true);
  const hStreets = streetSpans(rng, cfg, cfg.blockRows, cfg.innerMainStreets.horizontal, false);
  const cols = splitAxis(rng, cfg.width, cfg.blockCols, vStreets, cfg.streetJitter, true);
  const rows = splitAxis(rng, cfg.height, cfg.blockRows, hStreets, cfg.streetJitter, false);
  for (const s of vStreets) markStreet(map, { x: s.start, y: 0, w: s.end - s.start, h: map.height }, s.main);
  for (const s of hStreets) markStreet(map, { x: 0, y: s.start, w: map.width, h: s.end - s.start }, s.main);
  map.spawn = { x: 1, y: Math.floor(cfg.height / 2) };
  if (cfg.spawnAtCenter) map.spawn = centralStreet(map) ?? map.spawn;

  for (const lot of planLots(map, rng, cfg, cols, rows, vStreets, hStreets)) {
    if (lot.kind === 'building' || lot.kind === 'special') {
      const placed = placeBuilding(map, rng, lot, lot.blueprints);
      if (!placed) placeOpenLotProps(map, rng, cfg, { ...lot, kind: 'park' });
      else if (lot.kind === 'building') packSmallBuildings(map, rng, lot, placed);
    } else {
      placeOpenLotProps(map, rng, cfg, lot);
    }
  }
  ensureThroughBuildings(map, cfg.minThroughBuildings);
  placeStreetCover(map, rng, cfg);
  placeDumpsters(map, rng, cfg);
  return map;
}

/**
 * Fill the rest of a building lot along its long side with more small buildings while they fit
 * (lots are deep, small houses are not).
 */
function packSmallBuildings(map: GridMap, rng: Rng, lot: Rect, first: Rect): void {
  const small = BLUEPRINTS.filter((b) => b.sizeClass === 'small');
  let used = first;
  for (let i = 0; i < 2; i++) {
    const horizontal = lot.w >= lot.h;
    const before = horizontal ? used.x - lot.x : used.y - lot.y;
    const after = horizontal ? lot.x + lot.w - (used.x + used.w) : lot.y + lot.h - (used.y + used.h);
    const rest: Rect = horizontal
      ? before >= after
        ? { ...lot, w: before }
        : { ...lot, x: used.x + used.w, w: after }
      : before >= after
        ? { ...lot, h: before }
        : { ...lot, y: used.y + used.h, h: after };
    const next = placeBuilding(map, rng, rest, small);
    if (!next) return;
    used = horizontal ? { ...lot, x: Math.min(used.x, next.x), w: Math.max(used.x + used.w, next.x + next.w) - Math.min(used.x, next.x) } : { ...lot, y: Math.min(used.y, next.y), h: Math.max(used.y + used.h, next.y + next.h) - Math.min(used.y, next.y) };
  }
}

/**
 * Street spans with widths filled in later by splitAxis. Vertical: the entry street (left edge,
 * main) plus blockCols-1 inner streets; horizontal: blockRows-1 inner streets. `innerMain` of the
 * inner ones (chosen by rng) are main roads, the rest alleys.
 */
function streetSpans(rng: Rng, cfg: CityMapConfig, blocks: number, innerMain: number, leading: boolean): StreetSpan[] {
  const inner = Array.from({ length: blocks - 1 }, (_, i) => i);
  const mains = new Set<number>();
  while (mains.size < Math.min(innerMain, inner.length)) mains.add(inner[rng.int(0, inner.length - 1)]);
  const spans: StreetSpan[] = leading ? [{ start: 0, end: cfg.mainStreetWidth, main: true }] : [];
  for (const i of inner) spans.push({ start: 0, end: mains.has(i) ? cfg.mainStreetWidth : cfg.alleyWidth, main: mains.has(i) });
  return spans;
}

/** Split an axis into block ranges; fills in each street span's position (its `end` holds its width on input). */
function splitAxis(rng: Rng, length: number, count: number, streets: StreetSpan[], jitter: number, leading: boolean): Range[] {
  const widths = streets.map((s) => s.end - s.start);
  const free = length - widths.reduce((a, b) => a + b, 0);
  const sizes: number[] = [];
  for (let i = 0; i < count; i++) sizes.push(Math.floor(free / count) + (i < free % count ? 1 : 0));
  for (let i = 0; i < count - 1; i++) {
    const shift = rng.int(-jitter, jitter);
    sizes[i] += shift;
    sizes[i + 1] -= shift;
  }
  const ranges: Range[] = [];
  let pos = 0;
  let s = 0;
  if (leading) {
    streets[0].start = 0;
    streets[0].end = widths[0];
    pos = widths[0];
    s = 1;
  }
  sizes.forEach((size, i) => {
    ranges.push({ start: pos, end: pos + size });
    pos += size;
    if (i < count - 1) {
      streets[s].start = pos;
      streets[s].end = pos + widths[s];
      pos += widths[s];
      s++;
    }
  });
  return ranges;
}

function markStreet(map: GridMap, r: Rect, main: boolean): void {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = y * map.width + x;
      map.surface[i] = SURFACE.Street;
      // Where a main road crosses an alley, the crossing counts as main.
      if (main || map.streetClass[i] !== STREET.Main) map.streetClass[i] = main ? STREET.Main : STREET.Alley;
    }
  }
}

/** The main-road tile nearest the map center (ties: row-major first); main roads never become lots. */
function centralStreet(map: GridMap): TilePos | null {
  const cx = map.width / 2;
  const cy = map.height / 2;
  let best: TilePos | null = null;
  let bestD = Infinity;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.streetClass[y * map.width + x] !== STREET.Main || !isWalkable(map, x, y)) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < bestD) {
        best = { x, y };
        bestD = d;
      }
    }
  }
  return best;
}
