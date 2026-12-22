/**
 * Draw order (TASK 9b), bottom to top. Every view takes its depth from here so the stacking is
 * defined in one place: ground -> decals -> floors -> shadows -> props/cover -> containers ->
 * walls/windows/doors -> units -> roofs -> objective markers -> fog -> effects -> overlays.
 */
export const LAYER = {
  ground: 0,
  decals: 1,
  floors: 2,
  shadows: 3,
  props: 4,
  containers: 5,
  walls: 6,
  doors: 7,
  stains: 8,
  units: 9,
  roofs: 10,
  objectives: 11,
  markers: 12,
  fogDim: 13,
  fog: 14,
  effects: 15,
  overlays: 20,
  badges: 21,
  lod: 22,
  labels: 23,
} as const;

export type LayerName = keyof typeof LAYER;
