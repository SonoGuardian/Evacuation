/**
 * Reinforcement pressure (TASK 8g): while a mission drags on, small groups arrive from the map edge.
 * Times in seconds. `groupSize` is an inclusive range; spawning stops after `maxTotal` zombies.
 */
export interface PressureConfig {
  startSeconds: number;
  intervalSeconds: number;
  groupSize: [number, number];
  maxTotal: number;
}

export const PRESSURE = {
  block: { startSeconds: 90, intervalSeconds: 75, groupSize: [2, 3], maxTotal: 8 } satisfies PressureConfig,
  district: { startSeconds: 120, intervalSeconds: 60, groupSize: [3, 4], maxTotal: 16 } satisfies PressureConfig,
  /** Edge tiles closer than this to a soldier are not used (tiles). */
  minDistanceFromSquad: 10,
  /** How deep from the edge to look when the outer ring has no usable tile (tiles). */
  edgeDepth: 3,
  /** Share of each group that are Runners (rounded down); the rest are Walkers. */
  runnerShare: 0.25,
} as const;
