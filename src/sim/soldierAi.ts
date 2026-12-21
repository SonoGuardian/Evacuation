import { COMBAT } from '../data/combat';
import { getRole } from '../data/roles';
import { getWeapon } from '../data/weapons';
import { applyDamage, damageAt, distance, hitChance, rollHit, tickDown } from './combat';
import { hasLineOfSight, isBehindCover } from './los';
import { emitNoise } from './noise';
import { type Unit, type Zombie, isAlive } from './unit';
import { type World, findZombie } from './world';

/** Soldiers aim and shoot on their own: focus target first, otherwise the nearest visible zombie. */
export function stepSoldierCombat(world: World, unit: Unit, dt: number): void {
  const weapon = getWeapon(unit.weaponId);
  unit.cooldown = tickDown(unit.cooldown, dt);
  if (unit.reloadLeft > 0) {
    unit.reloadLeft = tickDown(unit.reloadLeft, dt);
    if (unit.reloadLeft === 0) {
      unit.ammo = weapon.magazine;
      unit.spareMags--;
    }
  }

  const focus = unit.focusTargetId !== null ? findZombie(world, unit.focusTargetId) : undefined;
  if (focus && !isAlive(focus)) unit.focusTargetId = null;

  const target = focus && isAlive(focus) && canEngage(world, unit, focus) ? focus : nearestEngageable(world, unit);
  unit.targetId = target ? target.id : null;
  if (!target || unit.cooldown > 0 || unit.reloadLeft > 0 || unit.ammo === 0) return;

  fire(world, unit, target);
  startReloadIfEmpty(unit);
}

/** Begin a reload when the magazine is empty and a spare one is left. */
export function startReloadIfEmpty(unit: Unit): void {
  if (unit.ammo === 0 && unit.reloadLeft === 0 && unit.spareMags > 0) {
    unit.reloadLeft = getWeapon(unit.weaponId).reloadTime;
  }
}

export function isOutOfAmmo(unit: Unit): boolean {
  return unit.ammo === 0 && unit.spareMags === 0 && unit.reloadLeft === 0;
}

function engageRange(unit: Unit): number {
  return Math.min(getWeapon(unit.weaponId).range, getRole(unit.roleId).sightRange);
}

function canEngage(world: World, unit: Unit, z: Zombie): boolean {
  return distance(unit, z) <= engageRange(unit) && hasLineOfSight(world.map, unit.pos, z.pos);
}

function nearestEngageable(world: World, unit: Unit): Zombie | null {
  let best: Zombie | null = null;
  let bestD = Infinity;
  const range = engageRange(unit);
  for (const z of world.zombies) {
    if (!isAlive(z)) continue;
    const d = distance(unit, z);
    if (d > range || d >= bestD) continue;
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
  });
  const hit = rollHit(world.rng, chance);
  world.stats.shotsFired++;
  unit.ammo--;
  unit.cooldown = weapon.fireInterval;
  world.shots.push({
    tick: world.tick,
    shooterId: unit.id,
    targetId: target.id,
    from: { ...unit.pos },
    to: { ...target.pos },
    hit,
  });
  if (hit) {
    world.stats.hits++;
    applyDamage(world, target, damageAt(weapon, d));
    if (!isAlive(target)) world.stats.kills++;
  }
  emitNoise(world, unit.pos, weapon.noiseRadius);
}
