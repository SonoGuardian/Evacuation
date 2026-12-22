/**
 * Camera limits (TASK 8f). `maxZoomOutTiles`: the most map tiles that may fit across the screen at
 * the furthest zoom-out. null = no limit (the whole map can be shown, current behaviour). The clamp
 * is implemented in src/render/camera.ts but off; it prepares "you cannot see the whole map".
 */
export const CAMERA = {
  maxZoomOutTiles: null as number | null,
} as const;
