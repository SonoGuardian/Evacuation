/**
 * Visual parameters (TASK 9): texture resolution, DPR cap, chunking, colour grading, fog, zoom LOD,
 * inspect timing, effect caps and the marker language. Render-only data; the sim never reads it.
 */
export const VISUALS = {
  /** Procedural textures are painted at this many pixels per tile (2x the 32 px logical tile). */
  textureTileSize: 64,
  /** The canvas renders at min(devicePixelRatio, maxDpr). */
  maxDpr: 2,
  /** Static map layers are baked into render textures of this many tiles square. */
  chunkTiles: 16,
  /** Chunk textures are baked at min(DPR, this) pixels per world pixel. */
  chunkResolution: 2,
  /** Baked shadow offset (towards bottom-right, light from top-left), in tile fractions. */
  shadow: { low: 0.08, bulky: 0.16, wall: 0.12, alpha: 0.35 },
  /** Wall top highlight (light from top-left) and bottom-right contact edge, in tile fractions. */
  wallEdge: { light: 0.07, lightAlpha: 0.16, dark: 0.09, darkAlpha: 0.32 },
  /** A street run wider than this many tiles is a crossing, not a road (lane marks, crosswalks). */
  maxRoadWidth: 6,
  /** Grass instead of bare lot: share of 4 x 4 tile cells (low-frequency, by hash). */
  grassShare: 0.4,
  /** Chance of a small decal (crack, stain, debris, manhole) on a street or lot tile. */
  decalChance: 0.09,
} as const;

/** Colour grading for the grim tone (camera colour matrix in WebGL, pre-tinted textures in Canvas). */
export interface Grading {
  /** -1..1, 0 = unchanged. */
  saturation: number;
  /** -1..1, 0 = unchanged. */
  contrast: number;
  /** Per-channel multipliers (cool tint). */
  tint: readonly [number, number, number];
  /** 0..1 strength of the dark screen edges. */
  vignette: number;
}

export const GRADING: { grim: Grading; original: Grading } = {
  grim: { saturation: -0.25, contrast: 0.08, tint: [0.94, 0.98, 1.06], vignette: 0.28 },
  original: { saturation: 0, contrast: 0, tint: [1, 1, 1], vignette: 0 },
};

/** Ambient tint per mission tier (one value for now, TASK 9f). Multiplies the grading tint. */
export const AMBIENT_TINT: readonly (readonly [number, number, number])[] = [[1, 1, 1]];

export const FOG = {
  /** Alpha of the dark layer over never-seen tiles. */
  unseen: 0.92,
  /** Alpha over remembered (seen, not visible) tiles. */
  remembered: 0.55,
  /** High-contrast mode: lighter memory. */
  rememberedHighContrast: 0.4,
  /** Colour of the fog layer (cool near-black). */
  color: 0x05080c,
  /** Outside the map (darker than unseen fog, so the map edge reads). */
  outside: 0x020304,
  /** Map edge line. */
  border: 0x39424a,
  /** Interiors are drawn this much darker than outdoors. */
  interiorShade: 0.12,
  /** A shot lights the ground around the shooter for this many ticks, this radius (tiles). */
  shotLight: { ticks: 3, radius: 2.2, alpha: 0.18 },
} as const;

export const LOD = {
  /** Below this many screen px per tile, decals hide and points of interest become icons. */
  iconBelowTilePx: 20,
  /** On-screen size of point-of-interest icons and badges (CSS px). */
  poiIconPx: 18,
  /** Building type labels on roofs show above this many screen px per tile. */
  labelAboveTilePx: 26,
  /** Crossfade time (ms); instant with reduced motion. */
  fadeMs: 200,
  /** Markers scale with zoom up to this many times their base size. */
  markerScaleCap: 1.6,
} as const;

export const INSPECT = {
  hoverMs: 400,
  longPressMs: 500,
} as const;

export const EFFECTS = {
  stainFadeSeconds: 20,
  maxStains: 40,
  muzzleTicks: 2,
  impactTicks: 4,
  dustTicks: 8,
  hitFlashTicks: 3,
  /** How long the reinforcement direction chevron stays at the map edge. */
  reinforcementSeconds: 8,
} as const;

/** Marker language (TASK 9e). Shapes are unique; colours come from a few families. */
export type MarkerId = 'order' | 'queued' | 'focus' | 'extraction' | 'item' | 'hint' | 'container' | 'noise' | 'reinforcement' | 'formation';
export type MarkerShape = 'chevron' | 'dashedChevron' | 'bracket' | 'hatchedRing' | 'plinthCase' | 'dashedQuestion' | 'cornerMark' | 'thinRing' | 'edgeChevron' | 'outline';

export interface MarkerDef {
  id: MarkerId;
  shape: MarkerShape;
  color: number;
  /** Outline (dark) and edge (light) widths in screen px. */
  outline: number;
}

export const MARKER_COLORS = {
  amber: 0xd8a24a,
  amberDim: 0xb48a46,
  white: 0xeae6d6,
  zone: 0xa9bba0,
  cyan: 0xbfe0e4,
  warm: 0xf2e2c0,
  danger: 0xe0703c,
  dark: 0x080a0c,
} as const;

export const MARKERS: readonly MarkerDef[] = [
  { id: 'order', shape: 'chevron', color: MARKER_COLORS.amber, outline: 2 },
  { id: 'queued', shape: 'dashedChevron', color: MARKER_COLORS.amber, outline: 2 },
  { id: 'focus', shape: 'bracket', color: MARKER_COLORS.white, outline: 2 },
  { id: 'extraction', shape: 'hatchedRing', color: MARKER_COLORS.zone, outline: 2 },
  { id: 'item', shape: 'plinthCase', color: MARKER_COLORS.cyan, outline: 2 },
  { id: 'hint', shape: 'dashedQuestion', color: MARKER_COLORS.cyan, outline: 2 },
  { id: 'container', shape: 'cornerMark', color: MARKER_COLORS.warm, outline: 1 },
  { id: 'noise', shape: 'thinRing', color: MARKER_COLORS.danger, outline: 1 },
  { id: 'reinforcement', shape: 'edgeChevron', color: MARKER_COLORS.danger, outline: 2 },
  { id: 'formation', shape: 'outline', color: MARKER_COLORS.amber, outline: 1 },
];

export function marker(id: MarkerId): MarkerDef {
  const m = MARKERS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown marker ${id}`);
  return m;
}
