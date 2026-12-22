import { getRole } from '../data/roles';
import { blocksSight } from './map';
import { hasLineOfSight, tilesOnSegment } from './los';
import { type Vec2, tileCenter } from './types';
import { type Unit, isAlive } from './unit';
import type { World } from './world';

/** Can this soldier see the point (within sight range and with clear line of sight)? */
export function soldierSees(world: World, unit: Unit, p: Vec2): boolean {
  if (!isAlive(unit)) return false;
  const range = getRole(unit.roleId).sightRange;
  if (Math.hypot(p.x - unit.pos.x, p.y - unit.pos.y) > range) return false;
  return hasLineOfSight(world.map, unit.pos, p);
}

/** Can any living soldier see the point? This is what the player is shown. */
export function squadSees(world: World, p: Vec2): boolean {
  return world.units.some((u) => soldierSees(world, u, p));
}

/**
 * Tiles the squad can currently see (1) or not (0), row-major.
 * A wall tile counts as seen when the line to it is clear up to the wall itself,
 * so building outlines stay readable at the edge of vision.
 */
export function visibleTiles(world: World): Uint8Array {
  const { map } = world;
  const seen = new Uint8Array(map.width * map.height);
  for (const u of world.units) {
    if (!isAlive(u)) continue;
    const r = getRole(u.roleId).sightRange;
    const x0 = Math.max(0, Math.floor(u.pos.x - r));
    const x1 = Math.min(map.width - 1, Math.ceil(u.pos.x + r));
    const y0 = Math.max(0, Math.floor(u.pos.y - r));
    const y1 = Math.min(map.height - 1, Math.ceil(u.pos.y + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * map.width + x;
        if (seen[idx]) continue;
        const c = tileCenter({ x, y });
        if (Math.hypot(c.x - u.pos.x, c.y - u.pos.y) > r) continue;
        if (clearUpTo(world, u.pos, c)) seen[idx] = 1;
      }
    }
  }
  return seen;
}

/** Line of sight that ignores the target tile itself (so walls and closed doors can be "seen"). */
function clearUpTo(world: World, from: Vec2, to: Vec2): boolean {
  const tiles = tilesOnSegment(from, to);
  const tx = Math.floor(to.x);
  const ty = Math.floor(to.y);
  for (const t of tiles) {
    if (t.x === tx && t.y === ty) continue;
    if (blocksSight(world.map, t.x, t.y)) return false;
  }
  return true;
}
