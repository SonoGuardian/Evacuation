import { reportSoldierDamage } from './report';
import { COMBAT } from '../data/combat';
import { getGait } from '../data/noise';
import { type ZombieDef, getZombieDef } from '../data/zombies';
import { applyDamage, distance, tickDown } from './combat';
import { pushEvent } from './events';
import { hasLineOfSight } from './los';
import { findPath } from './pathfinding';
import { tileOf } from './types';
import { type Unit, type Zombie, isAlive } from './unit';
import { type World, findUnit } from './world';

/**
 * Zombie behaviour: chase the nearest soldier it can see, strike when in reach.
 * If it loses sight, it keeps walking to where it last saw its target, then stops.
 * Without a target it walks toward the last gunshot it heard (see noise.ts).
 * Behaviour is the same for every type; speed, toughness and damage come from data.
 */
export function stepZombie(world: World, z: Zombie, dt: number): void {
  const def = getZombieDef(z.type);
  z.attackCooldown = tickDown(z.attackCooldown, dt);
  z.repathIn = tickDown(z.repathIn, dt);

  const seen = nearestVisibleSoldier(world, z, def);
  if (seen) {
    z.targetId = seen.id;
    z.investigate = null;
  }
  const target = z.targetId !== null ? findUnit(world, z.targetId) : undefined;
  if (!target || !isAlive(target)) {
    z.targetId = null;
    // Investigating a noise: the path was set by emitNoise; stop when it runs out.
    if (z.investigate && z.path.length === 0) z.investigate = null;
    return;
  }

  if (distance(z, target) <= def.attackRange) {
    z.path = [];
    z.moveTarget = null;
    if (z.attackCooldown === 0) {
      const before = target.hp;
      applyDamage(world, target, def.attackDamage);
      world.stats.damageTaken += before - target.hp;
      reportSoldierDamage(world, target, z, before - target.hp);
      pushEvent(world, isAlive(target) ? 'SoldierHit' : 'SoldierDown', { unitId: target.id, zombieId: z.id });
      z.lastAttackTick = world.tick;
      z.attackCooldown = def.attackInterval;
    }
    return;
  }

  // Only re-plan toward a target we can currently see; otherwise finish the last path.
  if (seen && z.repathIn === 0) {
    const goal = tileOf(target.pos);
    const path = findPath(world.map, tileOf(z.pos), goal);
    if (path) {
      z.path = path;
      z.moveTarget = goal;
    }
    z.repathIn = COMBAT.chaseRepathInterval;
  }
  if (!seen && z.path.length === 0) z.targetId = null;
}

/** Idle = not chasing and not investigating a sound. Idle zombies only notice soldiers up close. */
export function isIdle(z: Zombie): boolean {
  return z.targetId === null && z.investigate === null;
}

/** How far this zombie can notice this soldier right now. */
export function detectionRange(z: Zombie, def: ZombieDef, u: Unit): number {
  return isIdle(z) ? def.idleSight * getGait(u.gait).detectionFactor : def.sightRange;
}

function nearestVisibleSoldier(world: World, z: Zombie, def: ZombieDef): Unit | null {
  let best: Unit | null = null;
  let bestD = Infinity;
  for (const u of world.units) {
    if (!isAlive(u)) continue;
    const sight = detectionRange(z, def, u);
    const d = distance(z, u);
    if (d > sight || d >= bestD) continue;
    if (!hasLineOfSight(world.map, z.pos, u.pos)) continue;
    best = u;
    bestD = d;
  }
  return best;
}
