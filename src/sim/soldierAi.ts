import { pushEvent } from './events';
import { addTimeline, reportShot } from './report';
import { COMBAT } from '../data/combat';
import { getWeapon } from '../data/weapons';
import { applyDamage, damageAt, distance, hitChance, rollHit, tickDown } from './combat';
import { hasLineOfSight, isBehindCover } from './los';
import { emitNoise } from './noise';
import { type Unit, type Zombie, isAlive } from './unit';
import { type World, findZombie } from './world';

/**
 * Soldiers aim and shoot on their own: focus target first (any fire mode), otherwise the nearest
 * visible zombie that their fire mode allows.
 */
export function stepSoldierCombat(world: World, unit: Unit, dt: number): void {
  unit.cooldown = tickDown(unit.cooldown, dt);
  if (unit.reloadLeft > 0) {
    unit.reloadLeft = tickDown(unit.reloadLeft, dt);
    if (unit.reloadLeft === 0) {
      unit.ammo = unit.stats.magazine;
      unit.spareMags--;
      // Last magazine loaded (TASK 12a): once per time the spares run out.
      if (unit.spareMags === 0) pushEvent(world, 'LowAmmo', { unitId: unit.id });
    }
  }

  const focus = unit.focusTargetId !== null ? findZombie(world, unit.focusTargetId) : undefined;
  if (focus && !isAlive(focus)) unit.focusTargetId = null;

  const target = focus && isAlive(focus) && canEngage(world, unit, focus) ? focus : nearestEngageable(world, unit, dt);
  unit.targetId = target ? target.id : null;
  // A medic busy with a medkit (channeling) does not shoot.
  const busy = unit.heal !== null && !unit.heal.approaching;
  if (!target || busy || unit.cooldown > 0 || unit.reloadLeft > 0 || unit.ammo === 0) return;

  fire(world, unit, target);
  startReloadIfEmpty(world, unit);
}

/** Begin a reload when the magazine is empty and a spare one is left. */
export function startReloadIfEmpty(world: World, unit: Unit): void {
  if (unit.ammo === 0 && unit.reloadLeft === 0 && unit.spareMags > 0) {
    unit.reloadLeft = unit.stats.reloadTime;
    addTimeline(world, { kind: 'Reload', unitId: unit.id });
    pushEvent(world, 'ReloadStart', { unitId: unit.id });
  }
}

export function isOutOfAmmo(unit: Unit): boolean {
  return unit.ammo === 0 && unit.spareMags === 0 && unit.reloadLeft === 0;
}

function engageRange(unit: Unit): number {
  return Math.min(unit.stats.range, unit.stats.sightRange);
}

function canEngage(world: World, unit: Unit, z: Zombie): boolean {
  return distance(unit, z) <= engageRange(unit) && hasLineOfSight(world.map, unit.pos, z.pos);
}

/** May this soldier pick `z` on their own under their fire mode? */
export function fireModeAllows(world: World, unit: Unit, z: Zombie, dt: number): boolean {
  switch (unit.fireMode) {
    case 'free':
      return true;
    case 'hold':
      return false;
    case 'return': {
      const memoryTicks = Math.round(COMBAT.returnFireMemorySeconds / dt);
      if (z.lastAttackTick !== null && world.tick - z.lastAttackTick < memoryTicks) return true;
      if (z.targetId === null) return false;
      return world.units.some((u) => isAlive(u) && distance(u, z) <= COMBAT.returnFireRange);
    }
  }
}

function nearestEngageable(world: World, unit: Unit, dt: number): Zombie | null {
  if (unit.fireMode === 'hold') return null;
  let best: Zombie | null = null;
  let bestD = Infinity;
  const range = engageRange(unit);
  for (const z of world.zombies) {
    if (!isAlive(z)) continue;
    const d = distance(unit, z);
    if (d > range || d >= bestD) continue;
    if (!fireModeAllows(world, unit, z, dt)) continue;
    if (!hasLineOfSight(world.map, unit.pos, z.pos)) continue;
    best = z;
    bestD = d;
  }
  return best;
}

function fire(world: World, unit: Unit, target: Zombie): void {
  const weapon = getWeapon(unit.weaponId);
  const d = distance(unit, target);
  const chance = hitChance(weapon, {
    distance: d,
    targetInCover: isBehindCover(world.map, unit.pos, target.pos, COMBAT.coverReach),
    shooterMoving: unit.path.length > 0,
    accuracyMul: unit.stats.accuracyMul,
    longRangeAccuracyMul: unit.stats.longRangeAccuracyMul,
  });
  const hit = rollHit(world.rng, chance);
  world.stats.shotsFired++;
  world.stats.roundsSpent++;
  unit.ammo--;
  unit.cooldown = weapon.fireInterval;
  unit.lastShotTick = world.tick;
  world.shots.push({
    tick: world.tick,
    shooterId: unit.id,
    targetId: target.id,
    from: { ...unit.pos },
    to: { ...target.pos },
    hit,
  });
  let dealt = 0;
  if (hit) {
    world.stats.hits++;
    const before = target.hp;
    applyDamage(world, target, damageAt(weapon, d) * unit.stats.damageMul);
    dealt = before - target.hp;
    if (!isAlive(target)) {
      world.stats.kills++;
      unit.kills++;
    }
  }
  reportShot(world, unit, target, dealt, hit && !isAlive(target));
  emitNoise(world, unit.pos, unit.stats.weaponNoiseRadius, 'shot');
}
