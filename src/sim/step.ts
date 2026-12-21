import { COMBAT } from '../data/combat';
import { stepMovement } from './movement';
import { stepSoldierCombat } from './soldierAi';
import { isAlive } from './unit';
import type { MissionOutcome, World } from './world';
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
  const keepShots = Math.round(COMBAT.shotLogSeconds / dt);
  const keepNoise = Math.round(COMBAT.noiseLogSeconds / dt);
  world.shots = world.shots.filter((s) => world.tick - s.tick < keepShots);
  world.noises = world.noises.filter((n) => world.tick - n.tick < keepNoise);
  world.outcome = checkOutcome(world);
  world.tick++;
}

/** Squad dead = failed (checked first); every zombie dead = cleared. Empty missions never end. */
export function checkOutcome(world: World): MissionOutcome | null {
  if (world.outcome) return world.outcome;
  if (world.units.length > 0 && !world.units.some(isAlive)) return 'failed';
  if (world.zombies.length > 0 && !world.zombies.some(isAlive)) return 'cleared';
  return null;
}
