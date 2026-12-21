import { COMBAT } from '../data/combat';
import type { WeaponDef } from '../data/weapons';
import type { Rng } from './rng';
import type { Combatant } from './unit';
import type { World } from './world';

/** Damage after distance falloff. */
export function damageAt(weapon: WeaponDef, distance: number): number {
  if (distance <= weapon.falloffStart) return weapon.damage;
  const span = Math.max(weapon.range - weapon.falloffStart, 1e-6);
  const t = Math.min((distance - weapon.falloffStart) / span, 1);
  return weapon.damage * (1 - t * (1 - weapon.minDamageFactor));
}

export interface HitContext {
  distance: number;
  targetInCover: boolean;
  shooterMoving: boolean;
}

/** Chance (0..1) that one shot hits. */
export function hitChance(weapon: WeaponDef, ctx: HitContext): number {
  let chance = weapon.accuracy;
  if (ctx.distance > weapon.falloffStart) {
    const span = Math.max(weapon.range - weapon.falloffStart, 1e-6);
    const t = Math.min((ctx.distance - weapon.falloffStart) / span, 1);
    chance *= 1 - t * (1 - COMBAT.longRangeAccuracyFactor);
  }
  if (ctx.targetInCover) chance *= COMBAT.coverHitMultiplier;
  if (ctx.shooterMoving) chance *= COMBAT.movingAccuracyMultiplier;
  return Math.min(COMBAT.maxHitChance, Math.max(COMBAT.minHitChance, chance));
}

export function rollHit(rng: Rng, chance: number): boolean {
  return rng.next() < chance;
}

/** Apply damage; marks death (and stops movement) at 0 HP. */
export function applyDamage(world: World, target: Combatant, amount: number): void {
  if (target.diedAt !== null) return;
  target.hp = Math.max(0, target.hp - amount);
  if (target.hp === 0) {
    target.diedAt = world.tick;
    target.path = [];
    target.moveTarget = null;
  }
}

export function distance(a: Combatant, b: Combatant): number {
  return Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
}
