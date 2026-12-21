import { COMBAT } from '../data/combat';
import { stepMovement } from './movement';
import { stepSoldierCombat } from './soldierAi';
import { isAlive } from './unit';
import type { World } from './world';
import { stepZombie } from './zombieAi';

/**
 * Advance the world by exactly one fixed tick. Order matters for determinism:
 * zombies decide, soldiers shoot, then everyone moves.
 */
export function stepWorld(world: World, dt: number): void {
  for (const z of world.zombies) if (isAlive(z)) stepZombie(world, z, dt);
  for (const u of world.units) if (isAlive(u)) stepSoldierCombat(world, u, dt);
  for (const z of world.zombies) if (isAlive(z)) stepMovement(z, dt);
  for (const u of world.units) if (isAlive(u)) stepMovement(u, dt);
  const keepTicks = Math.round(COMBAT.shotLogSeconds / dt);
  world.shots = world.shots.filter((s) => world.tick - s.tick < keepTicks);
  world.tick++;
}
