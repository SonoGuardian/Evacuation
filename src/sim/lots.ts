import { BLUEPRINTS, type Blueprint } from '../data/buildings';
import type { CityMapConfig, LotKind } from '../data/maps';
import { blueprintVariants } from './blueprints';
import { type GridMap, STREET, SURFACE, TILE, getTile, isWalkable } from './map';
import type { Range, Rect, StreetSpan } from './mapgen';
import type { Rng } from './rng';

export interface Lot extends Rect {
  kind: LotKind | 'special';
  /** Blueprints that may go here (building lots), in no particular order. */
  blueprints: Blueprint[];
}

const bySize = (c: Blueprint['sizeClass']) => BLUEPRINTS.filter((b) => b.sizeClass === c);

/** True if some orientation of the blueprint fits the lot with a 1-tile margin all round. */
export function fits(bp: Blueprint, r: Rect): boolean {
  return blueprintVariants(bp).some((g) => g.w <= r.w - 2 && g.h <= r.h - 2);
}

/**
 * Blocks -> lots. First, special (large) buildings: two neighbouring blocks merged across the alley
 * between them, never near the spawn. Then the other blocks are split by 1-tile walkways (variable
 * lot sizes) and each lot gets a use by weight; building lots are small or medium.
 */
export function planLots(
  map: GridMap,
  rng: Rng,
  cfg: CityMapConfig,
  cols: Range[],
  rows: Range[],
  vStreets: StreetSpan[],
  hStreets: StreetSpan[],
): Lot[] {
  const lots: Lot[] = [];
  const used = new Set<string>();
  const vOffset = vStreets.length - (cols.length - 1); // the entry street comes first
  // Special candidates: whole blocks a large building fits in, else two blocks merged across an alley.
  const singles: { keys: string[]; rect: Rect; gap: Rect | null }[] = [];
  const pairs: { keys: string[]; rect: Rect; gap: Rect | null }[] = [];
  for (let i = 0; i < cols.length; i++) {
    for (let j = 0; j < rows.length; j++) {
      const block = rect(cols[i], rows[j]);
      singles.push({ keys: [`${i},${j}`], rect: block, gap: null });
      if (i + 1 < cols.length && !vStreets[i + vOffset].main) {
        const s = vStreets[i + vOffset];
        pairs.push({ keys: [`${i},${j}`, `${i + 1},${j}`], rect: { ...block, w: cols[i + 1].end - block.x }, gap: { x: s.start, y: block.y, w: s.end - s.start, h: block.h } });
      }
      if (j + 1 < rows.length && !hStreets[j].main) {
        const s = hStreets[j];
        pairs.push({ keys: [`${i},${j}`, `${i},${j + 1}`], rect: { ...block, h: rows[j + 1].end - block.y }, gap: { x: block.x, y: s.start, w: block.w, h: s.end - s.start } });
      }
    }
  }
  const large = bySize('large');
  const ok = (r: Rect) =>
    Math.hypot(r.x + r.w / 2 - map.spawn.x, r.y + r.h / 2 - map.spawn.y) >= cfg.specialMinSpawnDistance && large.some((bp) => fits(bp, r));
  const goodSingles = singles.filter((c) => ok(c.rect));
  const candidates = goodSingles.length > 0 ? goodSingles : pairs.filter((c) => ok(c.rect));
  const want = rng.int(cfg.specialBuildings[0], cfg.specialBuildings[1]);
  const placed: string[] = [];
  for (let n = 0; n < want && candidates.length > 0; ) {
    const p = candidates.splice(rng.int(0, candidates.length - 1), 1)[0];
    if (p.keys.some((k) => used.has(k))) continue;
    for (const k of p.keys) used.add(k);
    if (p.gap) fillRect(map, p.gap, SURFACE.Sidewalk, STREET.None);
    // Prefer a building type not used yet on this map.
    const fitting = large.filter((bp) => fits(bp, p.rect));
    const fresh = fitting.filter((bp) => !placed.includes(bp.id));
    const pool = fresh.length > 0 ? fresh : fitting;
    const pick = pool[rng.int(0, pool.length - 1)];
    placed.push(pick.id);
    lots.push({ ...p.rect, kind: 'special', blueprints: [pick] });
    n++;
  }
  for (let i = 0; i < cols.length; i++) {
    for (let j = 0; j < rows.length; j++) {
      if (used.has(`${i},${j}`)) continue;
      const block = rect(cols[i], rows[j]);
      // Medium buildings take a whole block; otherwise the block is split into smaller lots.
      const medium = bySize('medium').filter((bp) => fits(bp, block));
      if (medium.length > 0 && rng.chance(cfg.mediumShare)) {
        lots.push({ ...block, kind: 'building', blueprints: [medium[rng.int(0, medium.length - 1)]] });
        continue;
      }
      for (const r of splitBlock(map, rng, cfg, block, 0)) lots.push(assignKind(rng, cfg, r));
    }
  }
  for (const lot of lots) fillRect(map, lot, SURFACE.Sidewalk, STREET.None);
  return lots;
}

function rect(c: Range, r: Range): Rect {
  return { x: c.start, y: r.start, w: c.end - c.start, h: r.end - r.start };
}

/** Split a block along its long side with a 1-tile walkway (an alley), at most twice deep. */
function splitBlock(map: GridMap, rng: Rng, cfg: CityMapConfig, r: Rect, depth: number): Rect[] {
  const horizontal = r.w >= r.h;
  const long = horizontal ? r.w : r.h;
  if (depth >= 2 || long < cfg.minLotSize * 2 + 1 || !rng.chance(cfg.lotSplitChance)) return [r];
  const at = rng.int(cfg.minLotSize, long - cfg.minLotSize - 1);
  const walk: Rect = horizontal ? { x: r.x + at, y: r.y, w: 1, h: r.h } : { x: r.x, y: r.y + at, w: r.w, h: 1 };
  fillRect(map, walk, SURFACE.Sidewalk, STREET.Alley);
  const a: Rect = horizontal ? { ...r, w: at } : { ...r, h: at };
  const b: Rect = horizontal ? { ...r, x: r.x + at + 1, w: r.w - at - 1 } : { ...r, y: r.y + at + 1, h: r.h - at - 1 };
  return [...splitBlock(map, rng, cfg, a, depth + 1), ...splitBlock(map, rng, cfg, b, depth + 1)];
}

function assignKind(rng: Rng, cfg: CityMapConfig, r: Rect): Lot {
  const kinds = Object.keys(cfg.lotKinds) as LotKind[];
  const total = kinds.reduce((n, k) => n + cfg.lotKinds[k], 0);
  let roll = rng.next() * total;
  let kind: LotKind = 'empty';
  for (const k of kinds) {
    roll -= cfg.lotKinds[k];
    if (roll < 0) {
      kind = k;
      break;
    }
  }
  if (kind !== 'building') return { ...r, kind, blueprints: [] };
  const small = bySize('small').filter((bp) => fits(bp, r));
  const pool = small.length > 0 ? small : bySize('medium').filter((bp) => fits(bp, r));
  if (pool.length === 0) return { ...r, kind: 'park', blueprints: [] };
  return { ...r, kind: 'building', blueprints: [pool[rng.int(0, pool.length - 1)]] };
}

function fillRect(map: GridMap, r: Rect, surface: number, street: number): void {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      map.surface[y * map.width + x] = surface as GridMap['surface'][number];
      map.streetClass[y * map.width + x] = street;
    }
  }
}

/**
 * Make sure at least `min` buildings are shortcuts: give buildings with a roof (that aren't yet) a
 * door on the wall opposite their first entrance, where inside is floor and outside is open ground.
 */
export function ensureThroughBuildings(map: GridMap, min: number): void {
  let count = map.buildings.filter((b) => b.through).length;
  for (const b of map.buildings) {
    if (count >= min) return;
    if (b.through || !b.roof) continue;
    if (addOppositeDoor(map, b)) {
      b.through = true;
      count++;
    }
  }
}

function addOppositeDoor(map: GridMap, b: GridMap['buildings'][number]): boolean {
  const inB = (x: number, y: number) => map.buildingId[y * map.width + x] === b.id;
  // Which sides already have an entrance (door with open ground outside)?
  const sides = { N: false, S: false, E: false, W: false };
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      if (!inB(x, y) || getTile(map, x, y) !== TILE.Door) continue;
      if (!inB(x, y - 1) && isWalkable(map, x, y - 1)) sides.N = true;
      if (!inB(x, y + 1) && isWalkable(map, x, y + 1)) sides.S = true;
      if (!inB(x - 1, y) && isWalkable(map, x - 1, y)) sides.W = true;
      if (!inB(x + 1, y) && isWalkable(map, x + 1, y)) sides.E = true;
    }
  }
  const tries: [boolean, number, number, number, number][] = [
    // [want, dx, dy outward, scan along x?]
    [sides.S && !sides.N, 0, -1, 1, 0],
    [sides.N && !sides.S, 0, 1, 1, 0],
    [sides.E && !sides.W, -1, 0, 0, 1],
    [sides.W && !sides.E, 1, 0, 0, 1],
  ];
  for (const [want, dx, dy] of tries) {
    if (!want) continue;
    const cands: { x: number; y: number }[] = [];
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (!inB(x, y) || getTile(map, x, y) !== TILE.Wall) continue;
        const out = { x: x + dx, y: y + dy };
        const inn = { x: x - dx, y: y - dy };
        if (inB(out.x, out.y) || !isWalkable(map, out.x, out.y)) continue;
        if (!inB(inn.x, inn.y) || getTile(map, inn.x, inn.y) !== TILE.Floor) continue;
        const along = dx === 0 ? [getTile(map, x - 1, y), getTile(map, x + 1, y)] : [getTile(map, x, y - 1), getTile(map, x, y + 1)];
        if (along.some((t) => t !== TILE.Wall)) continue;
        cands.push({ x, y });
      }
    }
    if (cands.length === 0) continue;
    const c = cands[Math.floor(cands.length / 2)];
    map.tiles[c.y * map.width + c.x] = TILE.Door;
    return true;
  }
  return false;
}
