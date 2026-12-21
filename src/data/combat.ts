/** Global combat tuning shared by all weapons and creatures. */
export const COMBAT = {
  /** Hit chance multiplier when cover sits between shooter and target (next to the target). */
  coverHitMultiplier: 0.5,
  /** A cover tile counts if the line of fire crosses it within this many tiles of the target. */
  coverReach: 1.6,
  /** Hit chance multiplier when the shooter is walking. */
  movingAccuracyMultiplier: 0.75,
  /** Return fire: shoot a chasing zombie once it is this close (tiles) to any soldier. */
  returnFireRange: 5,
  /** Return fire: also shoot a zombie that hurt a soldier within this many seconds. */
  returnFireMemorySeconds: 2,
  minHitChance: 0.05,
  maxHitChance: 0.95,
  /** Zombies re-plan their chase path at most this often (seconds). */
  chaseRepathInterval: 0.5,
  /** A zombie already investigating a sound ignores new ones closer than this to its goal (tiles). */
  noiseReplanDistance: 3,
  /** How long noise events are kept for the renderer (seconds). */
  noiseLogSeconds: 1,
  /** How long shots are kept for the renderer to draw tracers (seconds). */
  shotLogSeconds: 0.5,
} as const;
