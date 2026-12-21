/** Rendering-only constants. The sim never sees pixels. */
export const RENDER_CONFIG = {
  tileSize: 32,
  minZoom: 0.4,
  maxZoom: 3,
  wheelZoomStep: 1.15,
  /** On small screens, never start zoomed out so far that a tile is smaller than this (screen px). */
  minStartTilePx: 28,
  /** Fraction of the screen the map fills on start. */
  fitMargin: 0.92,
  unitRadius: 0.36, // in tiles
  /** Sneaking soldiers are drawn this much smaller and shaded darker (render only). */
  sneakScale: 0.85,
  sneakShade: 0.3,
  /** How long a tracer stays visible, in sim ticks. */
  tracerTicks: 4,
  /** How long a gunshot noise ring is shown, in sim ticks. */
  noiseRingTicks: 16,
  /** Minimum pick radius in screen pixels (half of a 44px touch target). */
  minPickRadiusPx: 22,
  keyboardPanSpeed: 600, // screen px per second
} as const;
