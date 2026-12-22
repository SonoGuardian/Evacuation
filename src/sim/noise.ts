import { COMBAT } from '../data/combat';
import { findPath } from './pathfinding';
import { type Vec2, tileOf } from './types';
import { isAlive } from './unit';
import type { World } from './world';

/** 'shot' = gunfire (drawn as a ring), 'step' = footsteps (not drawn, to avoid clutter). */
export type NoiseKind = 'shot' | 'step';

/** A sound. Gunshots are kept briefly so the renderer can show them; footsteps are not logged. */
export interface NoiseEvent {
  tick: number;
  pos: Vec2;
  radius: number;
  kind: NoiseKind;
}

/**
 * Make a noise (shot or footstep): every living zombie within `radius` tiles that isn't already chasing a soldier
 * starts walking toward the sound. Distance is straight-line (walls don't muffle yet).
 */
export function emitNoise(world: World, pos: Vec2, radius: number, kind: NoiseKind = 'shot'): void {
  if (kind === 'shot') {
    world.lastLoudNoise = { ...pos };
    // Log one event per spot while it is still fresh (for the renderer); every shot still alerts.
    const logged = world.noises.some((n) => Math.hypot(n.pos.x - pos.x, n.pos.y - pos.y) < 1 && n.radius >= radius);
    if (!logged) world.noises.push({ tick: world.tick, pos: { ...pos }, radius, kind });
  }
  const goal = tileOf(pos);
  for (const z of world.zombies) {
    if (!isAlive(z) || z.targetId !== null) continue;
    if (Math.hypot(z.pos.x - pos.x, z.pos.y - pos.y) > radius) continue;
    // Don't re-plan for every shot from the same spot.
    const current = z.investigate;
    if (current && Math.hypot(current.x - goal.x, current.y - goal.y) <= COMBAT.noiseReplanDistance) continue;
    const path = findPath(world.map, tileOf(z.pos), goal);
    if (!path) continue;
    z.investigate = goal;
    z.path = path;
    z.moveTarget = goal;
  }
}
