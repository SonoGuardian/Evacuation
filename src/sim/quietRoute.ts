import { OBJECTIVE_PLACEMENT } from '../data/objectives';
import { isWalkable, nearestWalkableTiles } from './map';
import { findPath } from './pathfinding';
import { type TilePos, tileCenter, tileOf } from './types';
import { type Zombie, isAlive } from './unit';
import type { World } from './world';

/**
 * Two routes per mission (spawn -> (item ->) extraction):
 * - the **loud route** = the shortest one. It is the obvious way and is meant to be guarded:
 *   if fewer than `minLoudRouteZombies` zombies are near it, some are moved onto it.
 * - the **quiet route** = a detour that avoids the loud route where the map allows. It must stay
 *   at least `quietClearance` tiles from every zombie, so a mission can be done without a fight
 *   by sneaking. Zombies too close to it are moved to the nearest tile clear of it; after
 *   `quietRouteRetries` rounds the remaining offenders are removed.
 * No randomness: deterministic from the map, objective and spawns.
 */
export function enforceQuietRoute(world: World, minSpawnDistance = 0): void {
  const stops = routeStops(world);
  if (stops.length < 2) return;
  const P = OBJECTIVE_PLACEMENT;
  const loud = referenceRoute(world, stops);
  const quiet = quietRoute(world, stops);
  guardLoudRoute(world, loud, quiet);
  for (let attempt = 0; attempt < P.quietRouteRetries; attempt++) {
    const list = offenders(world, quiet, P.quietClearance);
    if (list.length === 0) return;
    for (const z of list) {
      // A wanderer whose patrol crosses the quiet route stops patrolling (it sleeps where it is moved).
      if (z.patrol) {
        z.patrol = null;
        z.idle = 'sleeping';
      }
      const spot = nearestClearTile(world, tileOf(z.pos), quiet, P.quietClearance, minSpawnDistance);
      if (spot) z.pos = tileCenter(spot);
    }
  }
  const drop = new Set(offenders(world, quiet, P.quietClearance).map((z) => z.id));
  world.zombies = world.zombies.filter((z) => !drop.has(z.id));
}

/** The detour as one tile list (starts at the spawn). */
export function quietRoute(world: World, stops: readonly TilePos[] = routeStops(world)): TilePos[] {
  const legs = quietRouteLegs(world, stops);
  return legs.length === 0 ? [] : [stops[0], ...legs.flat()];
}

/**
 * The detour, one leg per stop pair (each leg excludes its start tile): shortest route when tiles near
 * the whole loud route cost `loudRouteDetourCost` extra.
 */
export function quietRouteLegs(world: World, stops: readonly TilePos[] = routeStops(world)): TilePos[][] {
  if (stops.length < 2) return [];
  const { map } = world;
  const P = OBJECTIVE_PLACEMENT;
  const loud = referenceRoute(world, stops);
  const cost = new Float32Array(map.width * map.height);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (loud.some((t) => Math.hypot(t.x - x, t.y - y) <= P.loudRouteAvoidRadius)) cost[y * map.width + x] = P.loudRouteDetourCost;
    }
  }
  const legs: TilePos[][] = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    legs.push(findPath(map, stops[i], stops[i + 1], cost) ?? findPath(map, stops[i], stops[i + 1]) ?? []);
  }
  return legs;
}

/**
 * Make sure the shortest route is not free: if too few zombies stand near it, move the
 * highest-id zombies that are not already near it onto evenly spaced loud-route tiles that are
 * clear of the quiet route and away from the spawn.
 */
function guardLoudRoute(world: World, loud: readonly TilePos[], quiet: readonly TilePos[]): void {
  const P = OBJECTIVE_PLACEMENT;
  const near = (z: { pos: { x: number; y: number } }) => loud.some((t) => dist(t, z.pos) < P.loudRouteGuard);
  // Zombies that will be moved off the quiet route anyway do not count as guards.
  const staying = (z: Zombie) => !patrolSpots(z).some((p) => quiet.some((t) => dist(t, p) < P.quietClearance));
  const missing = P.minLoudRouteZombies - world.zombies.filter((z) => isAlive(z) && near(z) && staying(z)).length;
  if (missing <= 0) return;
  const spawn = tileCenter(world.map.spawn);
  const spots = loud.filter(
    (t) =>
      dist(t, spawn) >= P.loudRouteMinSpawnDistance &&
      quiet.every((q) => Math.hypot(q.x - t.x, q.y - t.y) >= P.quietClearance + 0.5),
  );
  if (spots.length === 0) return;
  const movable = world.zombies.filter((z) => isAlive(z) && !(near(z) && staying(z))).sort((a, b) => b.id - a.id);
  const count = Math.min(missing, movable.length);
  for (let i = 0; i < count; i++) {
    const spot = spots[Math.floor(((i + 1) * spots.length) / (count + 1))];
    movable[i].pos = tileCenter(spot);
    // Guards stand on the route (a patrol could wander onto the quiet one).
    movable[i].patrol = null;
    if (movable[i].idle === 'wandering') movable[i].idle = 'standing';
  }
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

/** Spawn, then the items needed (retrieve: the case; collect: the first `need` sites), then the zone. */
export function routeStops(world: World): TilePos[] {
  const o = world.objective;
  if (!o.zone || o.type === 'hold') return [];
  const stops = [world.map.spawn];
  for (const item of o.items.slice(0, o.need)) stops.push(tileOf(item.pos));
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

/** Shortest route through all stops, ignoring zombies (the loud route). */
export function referenceRoute(world: World, stops: readonly TilePos[]): TilePos[] {
  const route: TilePos[] = [stops[0]];
  for (let i = 0; i + 1 < stops.length; i++) route.push(...(findPath(world.map, stops[i], stops[i + 1]) ?? []));
  return route;
}

/** Zombies too close to the route: by position, or anywhere along a wanderer's patrol loop (8e). */
function offenders(world: World, route: readonly TilePos[], clearance: number) {
  return world.zombies.filter((z) => isAlive(z) && patrolSpots(z).some((p) => route.some((t) => dist(t, p) < clearance)));
}

/** Where a zombie may be while idle: its position, plus every tile of its patrol loop. */
function patrolSpots(z: Zombie): { x: number; y: number }[] {
  if (!z.patrol) return [z.pos];
  return [z.pos, ...z.patrol.legs.flat().map(tileCenter)];
}

function nearestClearTile(
  world: World,
  start: TilePos,
  route: readonly TilePos[],
  clearance: number,
  minSpawnDistance: number,
): TilePos | null {
  const spawn = world.map.spawn;
  const taken = new Set(world.zombies.map((z) => `${tileOf(z.pos).x},${tileOf(z.pos).y}`));
  const found = nearestWalkableTiles(world.map, start, 1, (t) => {
    if (taken.has(`${t.x},${t.y}`)) return false;
    const c = tileCenter(t);
    if (Math.hypot(t.x - spawn.x, t.y - spawn.y) < minSpawnDistance) return false;
    return route.every((r) => dist(r, c) >= clearance + 0.5);
  });
  return found[0] ?? null;
}

function tooClose(world: World, t: TilePos, clearance: number): boolean {
  return world.zombies.some((z) => isAlive(z) && patrolSpots(z).some((p) => dist(t, p) < clearance));
}

/** Distance from a tile's center to a point. */
function dist(t: TilePos, p: { x: number; y: number }): number {
  return Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y);
}
