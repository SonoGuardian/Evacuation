import { RENDER_CONFIG } from '../render/config';
import { worldToTile, worldToTileUnits } from '../render/coords';
import { RENDER_DPR } from '../render/dpr';
import type { TilePos, Vec2 } from '../sim/types';
import type { InputContext } from './context';

/** Movement (in CSS px) before a press counts as a drag rather than a click/tap. */
export const DRAG_THRESHOLD_PX = 8;

export function screenToTileUnits(ctx: InputContext, sx: number, sy: number): Vec2 {
  const w = ctx.camera.screenToWorld(sx, sy);
  return worldToTileUnits(w.x, w.y);
}

export function screenToTile(ctx: InputContext, sx: number, sy: number): TilePos {
  const w = ctx.camera.screenToWorld(sx, sy);
  return worldToTile(w.x, w.y);
}

/** Pick radius in tiles: at least half a 44px touch target at the current zoom. */
export function pickRadius(ctx: InputContext, minTiles: number): number {
  return Math.max(minTiles, RENDER_CONFIG.minPickRadiusPx / (RENDER_CONFIG.tileSize * ctx.camera.zoom));
}

export function movedBeyond(x0: number, y0: number, x1: number, y1: number): boolean {
  return Math.hypot(x1 - x0, y1 - y0) > DRAG_THRESHOLD_PX * RENDER_DPR; // pointer coords are game px
}
