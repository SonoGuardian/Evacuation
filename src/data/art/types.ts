import type { MarkerId } from '../visuals';
import type { ArtKind } from './kinds';

/**
 * Art pack mapping format (TASK 9a). A pack is a set of sheets (images under public/assets/<pack>/)
 * plus a mapping from ArtKind (optionally per variant/state) to a rectangle on a sheet.
 * Swapping a pack means writing a new mapping file, never changing render code.
 */
export interface PackSheet {
  id: string;
  /** Path under public/assets/, e.g. 'kenney-topdown/sheet.png'. */
  file: string;
  width: number;
  height: number;
}

export interface SpriteRef {
  sheet: string;
  /** x, y, w, h in sheet pixels. */
  rect: readonly [number, number, number, number];
  /** Extra scale on top of logicalTileSize / sourceTileSize (default 1). */
  scale?: number;
  /** Clockwise rotation applied at load time (default 0). */
  rotation?: 0 | 90 | 180 | 270;
  /** Multiplied into the sprite colour (0xRRGGBB), e.g. to tint walls per building type. */
  tint?: number;
}

export interface ArtPackMapping {
  id: string;
  name: string;
  /** Pixel size of one tile in the source art (16, 64, 128...). */
  sourceTileSize: number;
  /** 'nearest' for pixel art (integer scaling), 'linear' for vector art (mipmaps). */
  filter: 'nearest' | 'linear';
  /** Game tile size the art is scaled to (always 32). */
  logicalTileSize: 32;
  sheets: readonly PackSheet[];
  /**
   * Keys: `kind`, `kind:state` or `kind:variant:state` (most specific wins). Missing kinds fall back
   * to procedural drawing.
   */
  sprites: Readonly<Record<string, SpriteRef>>;
}

/** Most specific mapping key first. */
export function spriteKeys(kind: string, variant: number, state: string): string[] {
  return [`${kind}:${variant}:${state}`, `${kind}:${state}`, kind];
}

export function findSprite(pack: ArtPackMapping | null, kind: string, variant: number, state: string): SpriteRef | null {
  if (!pack) return null;
  for (const key of spriteKeys(kind, variant, state)) {
    const ref = pack.sprites[key];
    if (ref) return ref;
  }
  return null;
}

/** One swatch in the legend or art board: an art kind in a state, or a marker. */
export type Swatch = { kind: ArtKind; state: string } | { marker: MarkerId };
