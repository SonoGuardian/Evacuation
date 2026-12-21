import { OBJECTIVE_PLACEMENT } from '../data/objectives';
import { type GridMap, SURFACE, TILE, getSurface, getTile, isWalkable } from './map';
import type { ObjectiveState } from './objective';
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
  o.zone = o.type === 'hold' ? { ...map.spawn } : pickZone(map);
  clearCoverAround(map, o.zone, o.radius);
  if (o.type === 'retrieve') {
    const tile = pickItemTile(map, rng);
    o.item = { pos: tileCenter(tile), carriedBy: null };
  }
}

function pickZone(map: GridMap): TilePos {
  const edge: TilePos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const onEdge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
      if (onEdge && isWalkable(map, x, y)) edge.push({ x, y });
    }
  }
  const streets = edge.filter((t) => getSurface(map, t.x, t.y) === SURFACE.Street);
  const pool = streets.length > 0 ? streets : edge;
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

function pickItemTile(map: GridMap, rng: Rng): TilePos {
  const interior: TilePos[] = [];
  const fallback: TilePos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (getTile(map, x, y) !== TILE.Floor) continue;
      const far = Math.hypot(x - map.spawn.x, y - map.spawn.y) >= OBJECTIVE_PLACEMENT.itemMinSpawnDistance;
      if (!far) continue;
      (getSurface(map, x, y) === SURFACE.Interior ? interior : fallback).push({ x, y });
    }
  }
  // Every walkable tile is reachable from spawn (map generator guarantee, tested), so any pick is reachable.
  const pool = interior.length > 0 ? interior : fallback;
  return pool[rng.int(0, pool.length - 1)];
}
