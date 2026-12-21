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
  /** A route spawn -> (item ->) extraction must exist that stays at least this far from every zombie. */
  quietClearance: 3,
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
