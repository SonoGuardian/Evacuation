import { POPULATION } from '../data/population';
import { getZombieDef } from '../data/zombies';
import { tickDown } from './combat';
import { STREET, isWalkable } from './map';
import { findPath } from './pathfinding';
import type { Rng } from './rng';
import { type TilePos, tileOf } from './types';
import type { Zombie } from './unit';
import type { World } from './world';

/**
 * A seeded patrol on the zombie's street (TASK 8e): 2-4 waypoints on street tiles of the same class,
 * each 4-12 tiles from the previous one, looped. Legs are A* paths computed once here, so patrolling
 * costs no pathfinding at run time. Null if no waypoint fits.
 */
export function makePatrol(world: World, start: TilePos, rng: Rng): Zombie['patrol'] {
  const { map } = world;
  const cls = map.streetClass[start.y * map.width + start.x];
  const [minLeg, maxLeg] = POPULATION.patrolLegLength;
  const count = rng.int(POPULATION.patrolWaypoints[0], POPULATION.patrolWaypoints[1]);
  const waypoints: TilePos[] = [start];
  for (let i = 1; i < count; i++) {
    const from = waypoints[i - 1];
    const options: TilePos[] = [];
    for (let y = Math.max(0, from.y - maxLeg); y <= Math.min(map.height - 1, from.y + maxLeg); y++) {
      for (let x = Math.max(0, from.x - maxLeg); x <= Math.min(map.width - 1, from.x + maxLeg); x++) {
        const d = Math.hypot(x - from.x, y - from.y);
        if (d < minLeg || d > maxLeg || !isWalkable(map, x, y)) continue;
        const c = map.streetClass[y * map.width + x];
        if (c === (cls === STREET.None ? STREET.Alley : cls)) options.push({ x, y });
      }
    }
    if (options.length === 0) break;
    waypoints.push(options[rng.int(0, options.length - 1)]);
  }
  if (waypoints.length < 2) return null;
  const legs: TilePos[][] = [];
  for (let i = 0; i < waypoints.length; i++) {
    const path = findPath(map, waypoints[i], waypoints[(i + 1) % waypoints.length]);
    if (!path) return null;
    legs.push(path);
  }
  return { waypoints, legs, leg: 0 };
}

/**
 * Idle behaviour per tick for a wanderer with nothing to chase or investigate: wait out `resumeIn`
 * (it just lost a target), then walk the patrol loop; when off the loop, walk back to the nearest
 * waypoint first. Other idle modes stay put.
 */
export function stepIdle(world: World, z: Zombie, dt: number): void {
  const p = z.patrol;
  if (z.idle !== 'wandering' || !p) return;
  if (z.resumeIn > 0) {
    z.resumeIn = tickDown(z.resumeIn, dt);
    return;
  }
  if (z.path.length > 0) return;
  const here = tileOf(z.pos);
  const at = (t: TilePos) => here.x === t.x && here.y === t.y;
  const n = p.waypoints.length;
  if (at(p.waypoints[(p.leg + 1) % n])) p.leg = (p.leg + 1) % n;
  if (at(p.waypoints[p.leg])) {
    z.path = p.legs[p.leg].map((t) => ({ ...t }));
    z.moveTarget = p.waypoints[(p.leg + 1) % n];
    return;
  }
  p.leg = nearestWaypoint(z);
  const path = findPath(world.map, here, p.waypoints[p.leg]);
  if (path) {
    z.path = path;
    z.moveTarget = p.waypoints[p.leg];
  }
}

function nearestWaypoint(z: Zombie): number {
  const p = z.patrol!;
  let best = 0;
  let bestD = Infinity;
  p.waypoints.forEach((w, i) => {
    const d = Math.hypot(w.x + 0.5 - z.pos.x, w.y + 0.5 - z.pos.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Movement speed now: patrolling wanderers walk slower. */
export function zombieSpeed(z: Zombie): number {
  const patrolling = z.idle === 'wandering' && z.targetId === null && z.investigate === null;
  return patrolling ? z.moveSpeed * getZombieDef(z.type).wanderSpeedFactor : z.moveSpeed;
}
