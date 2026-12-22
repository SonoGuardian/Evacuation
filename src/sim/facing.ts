import { type Combatant, type Unit, type Zombie, isAlive } from './unit';
import { type Vec2, tileCenter } from './types';
import type { World } from './world';

/** Number of facing steps in a full turn (22.5 degrees each). */
export const FACING_STEPS = 16;

/**
 * Quantize a direction to 0..15: 0 = east (+x), increasing clockwise on screen (+y down). A zero vector
 * returns `keep`.
 */
export function facingOf(dx: number, dy: number, keep: number): number {
  if (dx === 0 && dy === 0) return keep;
  const step = Math.round(Math.atan2(dy, dx) / ((2 * Math.PI) / FACING_STEPS));
  return ((step % FACING_STEPS) + FACING_STEPS) % FACING_STEPS;
}

function toward(c: Combatant, p: Vec2): number {
  return facingOf(p.x - c.pos.x, p.y - c.pos.y, c.facing);
}

/** Next waypoint while walking, or null when standing. */
function heading(c: Combatant): Vec2 | null {
  return c.path.length > 0 ? tileCenter(c.path[0]) : null;
}

/**
 * Update facing after the tick's decisions and movement (TASK 10a). Soldiers face the target they are
 * aiming at, else the way they walk, else keep. Zombies face their next waypoint while chasing or
 * walking, and their target when standing at it (melee). Render-only; nothing in the sim reads it.
 */
export function stepFacing(world: World): void {
  for (const u of world.units) if (isAlive(u)) u.facing = soldierFacing(world, u);
  for (const z of world.zombies) if (isAlive(z)) z.facing = zombieFacing(world, z);
}

function soldierFacing(world: World, u: Unit): number {
  const target = u.targetId !== null ? world.zombies.find((z) => z.id === u.targetId) : undefined;
  if (target && isAlive(target)) return toward(u, target.pos);
  const next = heading(u);
  return next ? toward(u, next) : u.facing;
}

function zombieFacing(world: World, z: Zombie): number {
  const next = heading(z);
  if (next) return toward(z, next);
  const target = z.targetId !== null ? world.units.find((u) => u.id === z.targetId) : undefined;
  if (target && isAlive(target)) return toward(z, target.pos);
  return z.facing;
}
