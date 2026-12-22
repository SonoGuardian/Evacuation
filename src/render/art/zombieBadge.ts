import type { Zombie } from '../../sim/unit';
import type { ArtKind } from '../../data/art/kinds';

export type ZombieState = 'sleeping' | 'wandering' | 'chasing' | 'investigating' | 'standing';

/** What a visible zombie is doing, as the player reads it (badges, inspect card). Pure. */
export function zombieState(z: Zombie): ZombieState {
  if (z.targetId !== null) return 'chasing';
  if (z.investigate) return 'investigating';
  return z.idle;
}

/**
 * The badge over a visible zombie (TASK 9h). Standing zombies get none: they are the default and a
 * badge on every body would be clutter.
 */
export function zombieBadge(z: Zombie): ArtKind | null {
  const s = zombieState(z);
  return s === 'standing' ? null : (`badge.${s}` as ArtKind);
}
