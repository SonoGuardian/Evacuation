import type { ArtKind } from '../../data/art/kinds';

/**
 * The one way render code gets art (TASK 9a). A pack paints a kind/variant/state into a Canvas2D
 * context sized w x h pixels for a footprint of `tilesW x tilesH`. Procedural and atlas packs are
 * interchangeable; the library falls back to procedural for anything the atlas lacks.
 */
export interface ArtPack {
  readonly id: string;
  readonly filter: 'nearest' | 'linear';
  /** True if this pack has its own art for the kind (any variant/state). */
  has(kind: ArtKind, variant: number, state: string): boolean;
  /** Paint the art; returns false if the pack has nothing for it. */
  paint(ctx: CanvasRenderingContext2D, req: PaintRequest): boolean;
}

export interface PaintRequest {
  kind: ArtKind;
  variant: number;
  state: string;
  /** Footprint in tiles. */
  tilesW: number;
  tilesH: number;
  /** Pixels per tile in the target canvas. */
  tilePx: number;
}

/** Texture key shared by the library, chunks and views. */
export function textureKey(kind: ArtKind, variant: number, state: string): string {
  return `art:${kind}:${variant}:${state}`;
}
