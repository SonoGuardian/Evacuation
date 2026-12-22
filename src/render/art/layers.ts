/**
 * Draw order (TASK 9b), bottom to top. Every view takes its depth from here so the stacking is
 * defined in one place: ground -> decals -> floors -> shadows -> props/cover (all baked into the map
 * chunks, with walls and windows) -> containers -> doors -> units -> roofs -> fog -> effects ->
 * objective markers -> overlays. Objective markers sit above the fog on purpose (decisions.md, 9b):
 * the goal must stay readable in unexplored areas.
 */
export const LAYER = {
  ground: 0,
  containers: 5,
  doors: 6,
  stains: 7,
  units: 9,
  roofs: 10,
  fogDim: 12,
  fog: 13,
  ghosts: 14,
  effects: 15,
  objectives: 16,
  overlays: 20,
  badges: 21,
  lod: 22,
  labels: 23,
  guide: 40,
} as const;

export type LayerName = keyof typeof LAYER;
