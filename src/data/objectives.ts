/** Mission objective types. Distances in tiles, times in seconds. */
export type ObjectiveConfig =
  | { type: 'clear' }
  | { type: 'reach'; radius: number; holdSeconds: number }
  | { type: 'retrieve'; radius: number; holdSeconds: number; searchSeconds: number };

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
   * The shortest route spawn -> (item ->) extraction stays at least this far from every zombie.
   * 4 = sneaking Runner idle detection (2.5) + room for a 4-soldier group spreading off the route.
   */
  quietClearance: 4,
  /** Attempts to move zombies off the route before the offending ones are removed. */
  quietRouteRetries: 5,
  /** The item is never placed closer than this to the squad spawn. */
  itemMinSpawnDistance: 10,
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

export const CLEAR: ObjectiveConfig = { type: 'clear' };
