import type { ArtKind } from '../../data/art/kinds';

/**
 * One placed piece of art in tile coordinates (TASK 9b). `x, y, w, h` is the footprint on the map
 * after rotation; the texture is drawn rotated by `rot` around the footprint centre.
 */
export interface Stamp {
  kind: ArtKind;
  variant: number;
  state: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: 0 | 90 | 180 | 270;
  tint?: number;
  alpha?: number;
}

/** A flat colour rectangle in tile units (baked shadows, contact edges, highlights). */
export interface Shade {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  alpha: number;
}

/** Static map art, in draw order (see layers.ts). Baked once into chunk textures. */
export interface MapArt {
  ground: Stamp[];
  decals: Stamp[];
  floors: Stamp[];
  shadows: Shade[];
  props: Stamp[];
  walls: Stamp[];
  /** Wall highlights and contact edges, drawn last. */
  edges: Shade[];
}

export function stamp(kind: ArtKind, x: number, y: number, opts: Partial<Omit<Stamp, 'kind' | 'x' | 'y'>> = {}): Stamp {
  return { kind, variant: 0, state: '', w: 1, h: 1, rot: 0, ...opts, x, y };
}
