import { type GridMap, TILE, blocksSight, getTile } from './map';
import type { TilePos, Vec2 } from './types';

/**
 * Tiles crossed by the segment a->b, in order from a to b (grid traversal, Amanatides & Woo).
 * Includes the start and end tiles. Positions are in tile units.
 */
export function tilesOnSegment(a: Vec2, b: Vec2): TilePos[] {
  let x = Math.floor(a.x);
  let y = Math.floor(a.y);
  const endX = Math.floor(b.x);
  const endY = Math.floor(b.y);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
  let tMaxX = stepX > 0 ? (x + 1 - a.x) * tDeltaX : stepX < 0 ? (a.x - x) * tDeltaX : Infinity;
  let tMaxY = stepY > 0 ? (y + 1 - a.y) * tDeltaY : stepY < 0 ? (a.y - y) * tDeltaY : Infinity;
  const tiles: TilePos[] = [{ x, y }];
  const maxSteps = Math.abs(endX - x) + Math.abs(endY - y);
  for (let i = 0; i < maxSteps; i++) {
    // Exactly through a corner: step both axes, and count both side tiles so walls can't be slipped past.
    if (Math.abs(tMaxX - tMaxY) < 1e-9) {
      tiles.push({ x: x + stepX, y }, { x, y: y + stepY });
      x += stepX;
      y += stepY;
      tMaxX += tDeltaX;
      tMaxY += tDeltaY;
      i++;
    } else if (tMaxX < tMaxY) {
      x += stepX;
      tMaxX += tDeltaX;
    } else {
      y += stepY;
      tMaxY += tDeltaY;
    }
    tiles.push({ x, y });
  }
  return tiles;
}

/** True if no wall or closed door lies between the two points. Cover, windows and open doors do not block. */
export function hasLineOfSight(map: GridMap, a: Vec2, b: Vec2): boolean {
  for (const t of tilesOnSegment(a, b)) {
    if (blocksSight(map, t.x, t.y)) return false;
  }
  return true;
}

/**
 * True if the line of fire from `shooter` crosses a cover tile close to `target`
 * or window (within `reach` tiles of the target's center), i.e. the target is behind cover.
 */
export function isBehindCover(map: GridMap, shooter: Vec2, target: Vec2, reach: number): boolean {
  const targetTile = { x: Math.floor(target.x), y: Math.floor(target.y) };
  for (const t of tilesOnSegment(target, shooter)) {
    if (t.x === targetTile.x && t.y === targetTile.y) continue;
    if (Math.hypot(t.x + 0.5 - target.x, t.y + 0.5 - target.y) > reach) break;
    const tile = getTile(map, t.x, t.y);
    if (tile === TILE.Cover || tile === TILE.Window) return true;
  }
  return false;
}
