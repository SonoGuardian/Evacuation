import { OBJECTIVE_PLACEMENT } from '../data/objectives';
import { type GridMap, SURFACE, TILE, getSurface, getTile, isWalkable } from './map';
import type { ObjectiveState } from './objective';
import { pathDistances } from './pathfinding';
import type { Rng } from './rng';
import { type TilePos, tileCenter } from './types';

/**
 * Place the extraction zone (reach/retrieve) and the item (retrieve) on a generated map.
 * Zone: the walkable street tile on the map edge farthest from spawn (any walkable edge tile if
 * no street touches an edge). Cover inside the zone radius is removed so the squad fits.
 * Item: a random interior floor tile far enough from spawn. Uses `rng` only for the item.
 */
export function placeObjective(map: GridMap, rng: Rng, o: ObjectiveState): void {
  if (o.type === 'clear') return;
  // Hold: the zone is where the squad starts (the map's spawn, central street when configured).
  const dist = pathDistances(map, map.spawn);
  o.zone = o.type === 'hold' ? { ...map.spawn } : pickZone(map, dist);
  clearCoverAround(map, o.zone, o.radius);
  if (o.type === 'retrieve') {
    const tile = pickItemTile(map, rng, dist);
    o.item = { pos: tileCenter(tile), carriedBy: null };
  }
}

/**
 * Zone: an edge street tile whose walking distance from spawn is at least minRouteFraction of the
 * diagonal (the farthest in a straight line among them); if none qualifies, the one farthest on foot.
 */
function pickZone(map: GridMap, dist: Float64Array): TilePos {
  const edge: TilePos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const onEdge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
      if (onEdge && isWalkable(map, x, y)) edge.push({ x, y });
    }
  }
  const streets = edge.filter((t) => getSurface(map, t.x, t.y) === SURFACE.Street);
  const reach = (t: TilePos) => dist[t.y * map.width + t.x];
  const minRoute = OBJECTIVE_PLACEMENT.minRouteFraction * Math.hypot(map.width, map.height);
  const long = streets.filter((t) => reach(t) >= minRoute && reach(t) < Infinity);
  if (long.length === 0) {
    const all = (streets.length > 0 ? streets : edge).filter((t) => reach(t) < Infinity);
    return all.reduce((a, b) => (reach(b) > reach(a) ? b : a), all[0]);
  }
  const pool = long;
  let best = pool[0];
  let bestD = -1;
  for (const t of pool) {
    const d = Math.hypot(t.x - map.spawn.x, t.y - map.spawn.y);
    if (d > bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/** Remove cover props that touch the zone so every soldier can stand in it. */
function clearCoverAround(map: GridMap, zone: TilePos, radius: number): void {
  const c = tileCenter(zone);
  map.props = map.props.filter((p) => {
    let touches = false;
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= radius + 0.75) touches = true;
      }
    }
    if (touches) {
      for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) map.tiles[y * map.width + x] = TILE.Floor;
    }
    return !touches;
  });
}

function pickItemTile(map: GridMap, rng: Rng, dist: Float64Array): TilePos {
  const minRoute = OBJECTIVE_PLACEMENT.itemMinRouteFraction * Math.hypot(map.width, map.height);
  const interior: TilePos[] = [];
  const fallback: TilePos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (getTile(map, x, y) !== TILE.Floor) continue;
      const d = dist[y * map.width + x];
      const far = Math.hypot(x - map.spawn.x, y - map.spawn.y) >= OBJECTIVE_PLACEMENT.itemMinSpawnDistance && d >= minRoute && d < Infinity;
      if (!far) continue;
      (getSurface(map, x, y) === SURFACE.Interior ? interior : fallback).push({ x, y });
    }
  }
  // Every walkable tile is reachable from spawn (map generator guarantee, tested), so any pick is reachable.
  const pool = interior.length > 0 ? interior : fallback;
  if (pool.length > 0) return pool[rng.int(0, pool.length - 1)];
  // Tiny maps: the floor tile farthest on foot.
  let best = map.spawn;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < Infinity && dist[i] > dist[best.y * map.width + best.x] && map.tiles[i] === TILE.Floor) best = { x: i % map.width, y: Math.floor(i / map.width) };
  }
  return best;
}
