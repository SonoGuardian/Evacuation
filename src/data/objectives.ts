import { FINAL, type WaveConfig } from './finalMission';

/** Mission objective types. Distances in tiles, times in seconds. */
export type ObjectiveConfig =
  | { type: 'clear' }
  | { type: 'reach'; radius: number; holdSeconds: number }
  | { type: 'retrieve'; radius: number; holdSeconds: number; searchSeconds: number }
  /** Find `count` of `of` item sites (in distinct buildings), then extract (TASK 8d). */
  | { type: 'collect'; count: number; of: number; radius: number; holdSeconds: number; searchSeconds: number }
  | { type: 'hold'; radius: number; durationSeconds: number; waveMinDistance: number; waves: readonly WaveConfig[] };

export type ObjectiveType = ObjectiveConfig['type'];

export const OBJECTIVE_DEFAULTS = {
  /** Extraction zone / item pickup radius. */
  radius: 2.5,
  /** All living soldiers must stay in the zone this long. */
  holdSeconds: 1,
  /** A soldier must stay next to the item this long to pick it up. */
  searchSeconds: 3,
} as const;

/** Placement and the quiet-route guarantee (see src/sim/objectivePlacement.ts, quietRoute.ts). */
export const OBJECTIVE_PLACEMENT = {
  /**
   * The quiet route (a detour, not the shortest route) stays at least this far from every zombie.
   * 5 = sneaking Runner idle detection (2.5) + room for a 4-soldier group spreading up to 2 tiles off it.
   */
  quietClearance: 5,
  /** The quiet route avoids tiles this close to the shortest ("loud") route where it can... */
  loudRouteAvoidRadius: 6,
  /** ...by treating them as this many extra tiles of walking. */
  loudRouteDetourCost: 6,
  /** The loud (shortest) route should have at least this many zombies within `loudRouteGuard` tiles. */
  minLoudRouteZombies: 2,
  loudRouteGuard: 3,
  /** Zombies moved onto the loud route keep at least this distance from the squad spawn. */
  loudRouteMinSpawnDistance: 8,
  /** Attempts to move zombies off the route before the offending ones are removed. */
  quietRouteRetries: 5,
  /** The item is never placed closer than this to the squad spawn. */
  itemMinSpawnDistance: 10,
  /** The extraction zone's walking distance from spawn is at least this share of the map diagonal (8b). */
  minRouteFraction: 0.7,
  /** Items (retrieve, collect) are at least this share of the diagonal away on foot. */
  itemMinRouteFraction: 0.4,
} as const;

export const REACH: ObjectiveConfig = {
  type: 'reach',
  radius: OBJECTIVE_DEFAULTS.radius,
  holdSeconds: OBJECTIVE_DEFAULTS.holdSeconds,
};

export const RETRIEVE: ObjectiveConfig = {
  type: 'retrieve',
  radius: OBJECTIVE_DEFAULTS.radius,
  holdSeconds: OBJECTIVE_DEFAULTS.holdSeconds,
  searchSeconds: OBJECTIVE_DEFAULTS.searchSeconds,
};

export const COLLECT: ObjectiveConfig = {
  type: 'collect',
  count: 2,
  of: 3,
  radius: OBJECTIVE_DEFAULTS.radius,
  holdSeconds: OBJECTIVE_DEFAULTS.holdSeconds,
  searchSeconds: OBJECTIVE_DEFAULTS.searchSeconds,
};

/**
 * Approximate objectives (TASK 8d). Items (retrieve, collect) and the reach zone are shown as a hint
 * circle around a point offset from the true spot; it goes away once a soldier sees the target.
 */
export const HINTS = {
  hintRadius: 7,
  /** The circle's centre is this share of the radius (min..max) away from the target, seeded. */
  offsetShare: [0.25, 0.6] as const,
  /** Intel loot: reveals this radius around the hint centre as explored and tightens the hint... */
  intelRevealRadius: 12,
  /** ...to this share of its radius (the offset shrinks with it, so the target stays inside). */
  intelTighten: 0.5,
} as const;

/** Sim-side exploration counter (report): squad vision is sampled every this many ticks. */
export const EXPLORE = { sampleTicks: 10 } as const;

export const CLEAR: ObjectiveConfig = { type: 'clear' };

/** Final mission: hold the evacuation point in the map center until the transport arrives. */
export const HOLD: ObjectiveConfig = {
  type: 'hold',
  radius: FINAL.radius,
  durationSeconds: FINAL.durationSeconds,
  waveMinDistance: FINAL.waveMinDistance,
  waves: FINAL.waves,
};
