import { type Blueprint, DEFAULT_LEGEND, type TileSpec } from '../data/buildings/types';
import type { TilePos } from './types';

/** One orientation of a blueprint's floor 0, ready to stamp. */
export interface BlueprintGrid {
  id: string;
  w: number;
  h: number;
  /** Row-major tile specs. */
  cells: TileSpec[];
}

export type Side = 'N' | 'E' | 'S' | 'W';

export interface Entrance extends TilePos {
  side: Side;
}

/** Throws a readable error if the blueprint's rows don't match its size or use unknown characters. */
export function loadBlueprint(bp: Blueprint): BlueprintGrid {
  if (bp.floors.length !== 1) throw new Error(`Blueprint ${bp.id}: multi-floor not supported yet`);
  const rows = bp.floors[0];
  const legend = { ...DEFAULT_LEGEND, ...bp.legend };
  if (rows.length !== bp.size.h) throw new Error(`Blueprint ${bp.id}: ${rows.length} rows, size.h is ${bp.size.h}`);
  const cells: TileSpec[] = [];
  rows.forEach((row, y) => {
    if (row.length !== bp.size.w) throw new Error(`Blueprint ${bp.id}: row ${y} has ${row.length} chars, size.w is ${bp.size.w}`);
    for (const ch of row) {
      const spec = legend[ch];
      if (!spec) throw new Error(`Blueprint ${bp.id}: unknown character '${ch}' in row ${y}`);
      cells.push(spec);
    }
  });
  return { id: bp.id, w: bp.size.w, h: bp.size.h, cells };
}

/** All allowed orientations (rotations by 90 degrees, mirrored copies). The first is the original. */
export function blueprintVariants(bp: Blueprint): BlueprintGrid[] {
  const base = loadBlueprint(bp);
  const out: BlueprintGrid[] = [];
  const mirrors = bp.mirror ? [base, mirrorGrid(base)] : [base];
  for (const m of mirrors) {
    let g = m;
    for (let r = 0; r < (bp.rotations ? 4 : 1); r++) {
      out.push(g);
      g = rotateGrid(g);
    }
  }
  return out;
}

function rotateGrid(g: BlueprintGrid): BlueprintGrid {
  // 90 degrees clockwise: new (x, y) = old (y, h - 1 - x).
  const cells: TileSpec[] = [];
  for (let y = 0; y < g.w; y++) for (let x = 0; x < g.h; x++) cells.push(g.cells[(g.h - 1 - x) * g.w + y]);
  return { id: g.id, w: g.h, h: g.w, cells };
}

function mirrorGrid(g: BlueprintGrid): BlueprintGrid {
  const cells: TileSpec[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) cells.push(g.cells[y * g.w + (g.w - 1 - x)]);
  return { ...g, cells };
}

export function cellAt(g: BlueprintGrid, x: number, y: number): TileSpec | null {
  return x >= 0 && y >= 0 && x < g.w && y < g.h ? g.cells[y * g.w + x] : null;
}

/** Part of the building itself (not outside ground or outside props). */
export function isBuildingCell(s: TileSpec | null): boolean {
  return !!s && s.tile !== 'outside' && !s.outside;
}

function isPassable(s: TileSpec | null): boolean {
  return !!s && (s.tile === 'floor' || s.tile === 'door');
}

const DIRS: readonly [number, number, Side][] = [
  [0, -1, 'N'],
  [1, 0, 'E'],
  [0, 1, 'S'],
  [-1, 0, 'W'],
];

/** Doors (or open floor) of the building that touch outside ground; `side` is where outside is. */
export function entrancesOf(g: BlueprintGrid): Entrance[] {
  const out: Entrance[] = [];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const s = cellAt(g, x, y);
      if (!isBuildingCell(s) || !isPassable(s)) continue;
      const dir = DIRS.find(([dx, dy]) => !isBuildingCell(cellAt(g, x + dx, y + dy)));
      if (dir) out.push({ x, y, side: dir[2] });
    }
  }
  return out;
}

/** True if the building has entrances on two opposite sides (works as a shortcut). */
export function isThroughBuilding(g: BlueprintGrid): boolean {
  const sides = new Set(entrancesOf(g).map((e) => e.side));
  return (sides.has('N') && sides.has('S')) || (sides.has('E') && sides.has('W'));
}

/**
 * Checks: entrance count matches `entrances`, at least one door on the outer edge, and every floor
 * or door tile of the building is reachable from an entrance. Throws with the first problem.
 */
export function validateBlueprint(bp: Blueprint, g: BlueprintGrid = loadBlueprint(bp)): void {
  const ent = entrancesOf(g);
  if (ent.length !== bp.entrances) throw new Error(`Blueprint ${bp.id}: ${ent.length} entrances, expected ${bp.entrances}`);
  if (bp.roof && !ent.some((e) => cellAt(g, e.x, e.y)?.tile === 'door')) throw new Error(`Blueprint ${bp.id}: no door on the outer edge`);
  const seen = new Uint8Array(g.w * g.h);
  const queue: TilePos[] = ent.map((e) => ({ x: e.x, y: e.y }));
  for (const e of queue) seen[e.y * g.w + e.x] = 1;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const [dx, dy] of DIRS) {
      const x = c.x + dx;
      const y = c.y + dy;
      const s = cellAt(g, x, y);
      if (!isBuildingCell(s) || !isPassable(s) || seen[y * g.w + x]) continue;
      seen[y * g.w + x] = 1;
      queue.push({ x, y });
    }
  }
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const s = cellAt(g, x, y);
      if (isBuildingCell(s) && isPassable(s) && !seen[y * g.w + x]) throw new Error(`Blueprint ${bp.id}: tile (${x}, ${y}) is unreachable`);
    }
  }
  for (const rule of bp.populations) {
    if (rule.count[1] > 0 && !g.cells.some((s) => s.marker === rule.slot)) throw new Error(`Blueprint ${bp.id}: no '${rule.slot}' slots for its population`);
  }
}
