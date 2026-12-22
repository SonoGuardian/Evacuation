import { MinHeap } from './heap';
import { type GridMap, inBounds, isWalkable } from './map';
import type { TilePos } from './types';

const SQRT2 = Math.SQRT2;

const DIRS: readonly { x: number; y: number; cost: number }[] = [
  { x: 1, y: 0, cost: 1 },
  { x: -1, y: 0, cost: 1 },
  { x: 0, y: 1, cost: 1 },
  { x: 0, y: -1, cost: 1 },
  { x: 1, y: 1, cost: SQRT2 },
  { x: -1, y: 1, cost: SQRT2 },
  { x: 1, y: -1, cost: SQRT2 },
  { x: -1, y: -1, cost: SQRT2 },
];

/** Octile distance: exact cost on an empty 8-connected grid, so A* stays optimal. */
function heuristic(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
}

/**
 * A* on the tile grid, 8-directional. Diagonal steps are only allowed when both adjacent
 * orthogonal tiles are walkable (no cutting wall corners).
 * Returns the tiles to walk through, EXCLUDING `start` and including `goal`;
 * an empty array if start equals goal; or null if the goal is unreachable.
 * `extraCost` lets callers make some tiles expensive (used to find a detour around a route).
 */
export function findPath(
  map: GridMap,
  start: TilePos,
  goal: TilePos,
  /** Optional extra cost for entering each tile (row-major). Keeps the heuristic admissible (>= 0). */
  extraCost?: Float32Array,
): TilePos[] | null {
  if (!inBounds(map, goal.x, goal.y) || !isWalkable(map, goal.x, goal.y)) return null;
  if (start.x === goal.x && start.y === goal.y) return [];

  const w = map.width;
  const size = w * map.height;
  const gScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const startIdx = start.y * w + start.x;
  const goalIdx = goal.y * w + goal.x;

  const open = new MinHeap<number>();
  gScore[startIdx] = 0;
  open.push(startIdx, heuristic(start.x, start.y, goal.x, goal.y));

  while (open.size > 0) {
    const cur = open.pop() as number;
    if (cur === goalIdx) return reconstruct(cameFrom, cur, startIdx, w);
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % w;
    const cy = (cur - cx) / w;

    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!isWalkable(map, nx, ny)) continue;
      if (d.x !== 0 && d.y !== 0 && (!isWalkable(map, cx + d.x, cy) || !isWalkable(map, cx, cy + d.y))) {
        continue;
      }
      const ni = ny * w + nx;
      if (closed[ni]) continue;
      const g = gScore[cur] + d.cost + (extraCost ? extraCost[ni] : 0);
      if (g < gScore[ni]) {
        gScore[ni] = g;
        cameFrom[ni] = cur;
        open.push(ni, g + heuristic(nx, ny, goal.x, goal.y));
      }
    }
  }
  return null;
}

function reconstruct(cameFrom: Int32Array, end: number, startIdx: number, w: number): TilePos[] {
  const path: TilePos[] = [];
  for (let i = end; i !== startIdx; i = cameFrom[i]) {
    path.push({ x: i % w, y: Math.floor(i / w) });
  }
  return path.reverse();
}

/**
 * Walking distance (same moves as findPath) from `start` to every tile, row-major; Infinity where
 * unreachable. One Dijkstra pass, for placement rules that need many distances.
 */
export function pathDistances(map: GridMap, start: TilePos): Float64Array {
  const w = map.width;
  const dist = new Float64Array(w * map.height).fill(Infinity);
  const open = new MinHeap<number>();
  const s = start.y * w + start.x;
  dist[s] = 0;
  open.push(s, 0);
  while (open.size > 0) {
    const cur = open.pop() as number;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!isWalkable(map, nx, ny)) continue;
      if (d.x !== 0 && d.y !== 0 && (!isWalkable(map, cx + d.x, cy) || !isWalkable(map, cx, cy + d.y))) continue;
      const ni = ny * w + nx;
      const g = dist[cur] + d.cost;
      if (g < dist[ni]) {
        dist[ni] = g;
        open.push(ni, g);
      }
    }
  }
  return dist;
}

/** Total length of a path in tiles (diagonals count as sqrt 2). */
export function pathLength(start: TilePos, path: readonly TilePos[]): number {
  let len = 0;
  let prev = start;
  for (const p of path) {
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}
