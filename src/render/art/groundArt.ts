import { buildingArt } from '../../data/art/buildings';
import type { ArtKind } from '../../data/art/kinds';
import { VISUALS } from '../../data/visuals';
import { type GridMap, STREET, SURFACE, TILE } from '../../sim/map';
import { pick, unit } from './hash';
import { type Stamp, stamp } from './stamps';

/**
 * Ground, decals and floors from the sim map (TASK 9c), all deterministic from tile coords and the
 * map seed. The sim only knows Street / Sidewalk / Interior; the finer ground (road vs alley, curb,
 * lot, grass, parking) is decided here, for looks only.
 */
type Orient = 'v' | 'h' | 'x' | null;

const SIDES = [
  { dx: 0, dy: -1, rot: 0 },
  { dx: 1, dy: 0, rot: 90 },
  { dx: 0, dy: 1, rot: 180 },
  { dx: -1, dy: 0, rot: 270 },
] as const;

const DECALS: readonly ArtKind[] = ['decal.crack', 'decal.stain', 'decal.debris', 'decal.crack', 'decal.manhole'];

export function groundArt(map: GridMap, seed: number): { ground: Stamp[]; decals: Stamp[]; floors: Stamp[] } {
  const W = map.width;
  const H = map.height;
  const surf = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : map.surface[y * W + x]);
  const street = (x: number, y: number) => surf(x, y) === SURFACE.Street;
  const { hRun, vRun, hStart, vStart } = runs(map, street);
  const max = VISUALS.maxRoadWidth;
  const orient = (i: number): Orient => {
    const longH = hRun[i] > max;
    const longV = vRun[i] > max;
    return longH && longV ? 'x' : longV ? 'v' : longH ? 'h' : null;
  };
  const ground: Stamp[] = [];
  const decals: Stamp[] = [];
  const floors: Stamp[] = [];
  const treeTiles = new Set<number>();
  for (const p of map.props) if (p.kind === 'tree') for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) treeTiles.add(y * W + x);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const s = map.surface[i];
      const v = (n: number, salt: number) => pick(x, y, seed, n, salt);
      if (s === SURFACE.Interior) {
        if (map.tiles[i] === TILE.Wall) continue;
        const b = map.buildingId[i];
        const kind = b >= 0 ? buildingArt(map.buildings[b].type).floor : 'floor.concrete';
        floors.push(stamp(kind, x, y, { variant: v(4, 2) }));
        continue;
      }
      if (s === SURFACE.Street) {
        const main = map.streetClass[i] !== STREET.Alley;
        ground.push(stamp(main ? 'ground.road' : 'ground.alley', x, y, { variant: v(4, 1) }));
        const o = orient(i);
        if (main && (o === 'v' || o === 'h')) roadMarks(decals, map, x, y, o, { hRun, vRun, hStart, vStart }, orient);
        if (o !== 'x' && unit(x, y, seed, 9) < VISUALS.decalChance) decals.push(stamp(DECALS[v(DECALS.length, 10)], x, y, { variant: v(3, 11), rot: (v(4, 12) * 90) as Stamp['rot'] }));
        continue;
      }
      // Sidewalk surface: walkway, kerbside pavement, or an open lot / patch of grass.
      if (map.streetClass[i] === STREET.Alley) {
        ground.push(stamp('ground.alley', x, y, { variant: v(3, 1) }));
        continue;
      }
      const nearStreet = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => street(x + dx, y + dy)));
      if (nearStreet) {
        ground.push(stamp('ground.sidewalk', x, y, { variant: v(4, 1) }));
        for (const side of SIDES) if (street(x + side.dx, y + side.dy)) decals.push(stamp('decal.curb', x, y, { rot: side.rot }));
        continue;
      }
      // Low-frequency cells with a ragged edge (per-tile jitter), so lawns are patches, not squares.
      const grass = treeTiles.has(i) || unit(x >> 2, y >> 2, seed, 5) + (unit(x, y, seed, 6) - 0.5) * 0.4 < VISUALS.grassShare;
      ground.push(stamp(grass ? 'ground.grass' : 'ground.lot', x, y, { variant: v(3, 1) }));
      if (!grass && unit(x, y, seed, 13) < VISUALS.decalChance) decals.push(stamp(v(2, 14) ? 'decal.debris' : 'decal.crack', x, y, { variant: v(2, 15) }));
    }
  }
  return { ground, decals, floors };
}

interface Runs {
  hRun: Int16Array;
  vRun: Int16Array;
  hStart: Int16Array;
  vStart: Int16Array;
}

/** Length and start of the contiguous street run through each tile, along rows and columns. */
function runs(map: GridMap, street: (x: number, y: number) => boolean): Runs {
  const W = map.width;
  const H = map.height;
  const r: Runs = { hRun: new Int16Array(W * H), vRun: new Int16Array(W * H), hStart: new Int16Array(W * H), vStart: new Int16Array(W * H) };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; ) {
      if (!street(x, y)) { x++; continue; }
      let e = x;
      while (street(e + 1, y)) e++;
      for (let k = x; k <= e; k++) { r.hRun[y * W + k] = e - x + 1; r.hStart[y * W + k] = x; }
      x = e + 1;
    }
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; ) {
      if (!street(x, y)) { y++; continue; }
      let e = y;
      while (street(x, e + 1)) e++;
      for (let k = y; k <= e; k++) { r.vRun[k * W + x] = e - y + 1; r.vStart[k * W + x] = y; }
      y = e + 1;
    }
  }
  return r;
}

/** Dashed centre line along a road, and crosswalk stripes where it meets a crossing. */
function roadMarks(out: Stamp[], map: GridMap, x: number, y: number, o: 'v' | 'h', r: Runs, orient: (i: number) => Orient): void {
  const W = map.width;
  const i = y * W + x;
  const across = o === 'v' ? { start: r.hStart[i], width: r.hRun[i], at: x, along: y } : { start: r.vStart[i], width: r.vRun[i], at: y, along: x };
  const rot = o === 'v' ? 0 : 90;
  // Crosswalk on the road tiles next to a crossing.
  const [ax, ay, bx, by] = o === 'v' ? [x, y - 1, x, y + 1] : [x - 1, y, x + 1, y];
  const crossing = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < W && cy < map.height && orient(cy * W + cx) === 'x';
  if (crossing(ax, ay) || crossing(bx, by)) {
    out.push(stamp('decal.crosswalk', x, y, { rot }));
    return;
  }
  if (across.width < 3) return;
  const half = across.width / 2;
  const centreTile = across.start + Math.floor(half);
  if (across.at !== centreTile || across.along % 2 !== 0) return;
  const offset = across.width % 2 === 0 ? -0.5 : 0; // even width: the line sits on the tile boundary
  out.push(o === 'v' ? stamp('decal.lane', x + offset, y, { rot }) : stamp('decal.lane', x, y + offset, { rot }));
}
