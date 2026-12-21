import type { TilePos, Vec2 } from '../sim/types';
import { RENDER_CONFIG } from './config';

/** The only place that converts between sim tile units and world pixels (top-down for now). */
const T = RENDER_CONFIG.tileSize;

export function tileToWorld(p: Vec2): { x: number; y: number } {
  return { x: p.x * T, y: p.y * T };
}

export function worldToTileUnits(x: number, y: number): Vec2 {
  return { x: x / T, y: y / T };
}

export function worldToTile(x: number, y: number): TilePos {
  return { x: Math.floor(x / T), y: Math.floor(y / T) };
}

export function tilePxSize(): number {
  return T;
}
