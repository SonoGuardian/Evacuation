import { OBJECTIVE_PLACEMENT } from '../data/objectives';
import { isWalkable, nearestWalkableTiles } from './map';
import { findPath } from './pathfinding';
import { type TilePos, tileCenter, tileOf } from './types';
import { isAlive } from './unit';
import type { World } from './world';

/**
 * Quiet-route guarantee: there must be a walkable route spawn -> (item ->) extraction that stays at
 * least `quietClearance` tiles from every zombie, so a mission can be done without a fight.
 * Zombies too close to the shortest route are moved to the nearest tile clear of it; after
 * `quietRouteRetries` failed rounds the remaining offenders are removed. No randomness: deterministic.
 */
export function enforceQuietRoute(world: World): void {
  const stops = routeStops(world);
  if (stops.length < 2) return;
  const clearance = OBJECTIVE_PLACEMENT.quietClearance;
  for (let attempt = 0; attempt < OBJECTIVE_PLACEMENT.quietRouteRetries; attempt++) {
    if (hasQuietRoute(world, stops, clearance)) return;
    const route = referenceRoute(world, stops);
    for (const z of offenders(world, route, clearance)) {
      const spot = nearestClearTile(world, tileOf(z.pos), route, clearance);
      if (spot) z.pos = tileCenter(spot);
    }
  }
  if (hasQuietRoute(world, stops, clearance)) return;
  const route = referenceRoute(world, stops);
  const drop = new Set(offenders(world, route, clearance).map((z) => z.id));
  world.zombies = world.zombies.filter((z) => !drop.has(z.id));
}

const STEPS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/** Spawn, then the item (retrieve), then the extraction zone. */
export function routeStops(world: World): TilePos[] {
  const o = world.objective;
  if (!o.zone) return [];
  const stops = [world.map.spawn];
  if (o.item) stops.push(tileOf(o.item.pos));
  stops.push(o.zone);
  return stops;
}

/** Is every leg of the route walkable while keeping `clearance` from all living zombies? */
export function hasQuietRoute(world: World, stops: readonly TilePos[], clearance: number): boolean {
  const { map } = world;
  const blocked = new Uint8Array(map.width * map.height);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (tooClose(world, { x, y }, clearance)) blocked[y * map.width + x] = 1;
    }
  }
  for (let i = 0; i + 1 < stops.length; i++) {
    if (!reachableAvoiding(world, stops[i], stops[i + 1], blocked)) return false;
  }
  return true;
}

function reachableAvoiding(world: World, from: TilePos, to: TilePos, blocked: Uint8Array): boolean {
  const { map } = world;
  const w = map.width;
  if (blocked[from.y * w + from.x] || blocked[to.y * w + to.x]) return false;
  const seen = new Uint8Array(w * map.height);
  const queue: TilePos[] = [from];
  seen[from.y * w + from.x] = 1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === to.x && cur.y === to.y) return true;
    // 8-connected without corner cutting, the same moves units make (see pathfinding.ts).
    for (const [dx, dy] of STEPS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isWalkable(map, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!isWalkable(map, cur.x + dx, cur.y) || !isWalkable(map, cur.x, cur.y + dy))) continue;
      const idx = ny * w + nx;
      if (seen[idx] || blocked[idx]) continue;
      seen[idx] = 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

/** Shortest route through all stops, ignoring zombies. */
function referenceRoute(world: World, stops: readonly TilePos[]): TilePos[] {
  const route: TilePos[] = [stops[0]];
  for (let i = 0; i + 1 < stops.length; i++) route.push(...(findPath(world.map, stops[i], stops[i + 1]) ?? []));
  return route;
}

function offenders(world: World, route: readonly TilePos[], clearance: number) {
  return world.zombies.filter((z) => isAlive(z) && route.some((t) => dist(t, z.pos) < clearance));
}

function nearestClearTile(world: World, start: TilePos, route: readonly TilePos[], clearance: number): TilePos | null {
  const taken = new Set(world.zombies.map((z) => `${tileOf(z.pos).x},${tileOf(z.pos).y}`));
  const found = nearestWalkableTiles(world.map, start, 1, (t) => {
    if (taken.has(`${t.x},${t.y}`)) return false;
    const c = tileCenter(t);
    return route.every((r) => dist(r, c) >= clearance + 0.5);
  });
  return found[0] ?? null;
}

function tooClose(world: World, t: TilePos, clearance: number): boolean {
  return world.zombies.some((z) => isAlive(z) && dist(t, z.pos) < clearance);
}

/** Distance from a tile's center to a point. */
function dist(t: TilePos, p: { x: number; y: number }): number {
  return Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y);
}
