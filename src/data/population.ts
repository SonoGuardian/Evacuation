import type { ZombieTypeId } from './zombies';

/**
 * Where zombies start and how many (TASK 8e). Counts come from density per 100 map tiles (so bigger
 * maps get more), then the run tier factor. Buildings fill first from their blueprint `populations`
 * (special buildings carry packs), the rest goes outdoors by street class.
 */
export const POPULATION = {
  /** Zombies per 100 map tiles (width x height), before the run tier factor. */
  densityPer100: { walker: 0.75, runner: 0.18 } satisfies Record<ZombieTypeId, number>,
  /** The rolled count is density x area x (1 +- this). */
  countSpread: 0.15,
  /** Buildings take at most this share of a type's total; the rest are outdoors. */
  maxIndoorShare: 0.6,
  /** Outdoor placement weight per tile by street class; `open` = lots, parks, sidewalks. */
  outdoorWeight: { main: 3, alley: 1, open: 0.4 },
  /** Share of outdoor zombies on street tiles that patrol (the rest sleep among the wrecks). */
  wanderShare: 0.5,
  /** Wanderers per 100 map tiles, and a hard cap (bounds AI cost). */
  maxWanderersPer100: 0.25,
  maxWanderers: 10,
  /** Patrol: 2-4 waypoints, each this many tiles (min..max) from the previous one, on the same street class. */
  patrolWaypoints: [2, 4] as const,
  patrolLegLength: [4, 12] as const,
  /** Sneaking soldiers wake sleepers only this much closer (x wakeRadius). */
  sneakWakeFactor: 0.5,
} as const;
