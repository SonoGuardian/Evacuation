/**
 * Unit animation rules (TASK 10b). Durations in seconds, converted to sim ticks by the animator, so the
 * pause freezes animation and 2x speed doubles it.
 */
export type SoldierClip = 'idle' | 'idle_aim' | 'walk' | 'walk_aim' | 'sneak' | 'shoot' | 'reload' | 'hit' | 'channel' | 'death' | 'dead';
export type ZombieClip = 'idle' | 'sleep' | 'shamble' | 'run' | 'attack' | 'hit' | 'death' | 'dead';
export type ClipName = SoldierClip | ZombieClip;

export const SOLDIER_CLIPS: readonly SoldierClip[] = ['idle', 'idle_aim', 'walk', 'walk_aim', 'sneak', 'shoot', 'reload', 'hit', 'channel', 'death', 'dead'];
export const ZOMBIE_CLIPS: readonly ZombieClip[] = ['idle', 'sleep', 'shamble', 'run', 'attack', 'hit', 'death', 'dead'];

export const ANIM = {
  /** The shoot clip plays this long after a shot. */
  shotSeconds: 0.15,
  /** Hit flash after taking damage. */
  hitSeconds: 0.2,
  /** Zombie melee swing. */
  attackSeconds: 0.35,
  /** Death clip, then `dead` (last frame). */
  deathSeconds: 0.6,
  /** A unit moved less than this many tiles since the last tick counts as standing (no foot sliding). */
  moveEpsilon: 0.005,
  /** Default frame rate for clips a mapping doesn't specify. */
  defaultFps: 8,
} as const;

/**
 * When a pack lacks a clip, try these in order; the procedural layer covers anything left. One-shot
 * overlays (`hit`) fall back to the clip underneath, handled by the animator.
 */
export const CLIP_FALLBACK: Record<ClipName, readonly ClipName[]> = {
  idle: [],
  idle_aim: ['idle'],
  walk: ['idle'],
  walk_aim: ['walk', 'idle_aim', 'idle'],
  sneak: ['walk', 'idle'],
  shoot: ['idle_aim', 'idle'],
  reload: ['idle_aim', 'idle'],
  channel: ['idle'],
  hit: [],
  death: ['dead', 'idle'],
  dead: ['idle'],
  sleep: ['idle'],
  shamble: ['walk', 'idle'],
  run: ['shamble', 'walk', 'idle'],
  attack: ['idle'],
};

/** Clips that play once from an event tick; the rest loop with a per-unit phase offset. */
export const ONE_SHOT_CLIPS: ReadonlySet<ClipName> = new Set<ClipName>(['shoot', 'hit', 'attack', 'death']);
