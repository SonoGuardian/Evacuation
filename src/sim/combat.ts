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
  /** Shooter's accuracy multiplier (TASK 11b; 1 = base). */
  accuracyMul?: number;
  /** Extra multiplier beyond the weapon's optimal range (scope). */
  longRangeAccuracyMul?: number;
}

/** Accuracy multiplier from distance alone (the weapon's accuracy curve, see data/weapons.ts). */
export function rangeAccuracyFactor(weapon: WeaponDef, distance: number): number {
  const [optMin, optMax] = weapon.optimalRange;
  if (distance < optMin) {
    return weapon.closeFactor + (1 - weapon.closeFactor) * (distance / Math.max(optMin, 1e-6));
  }
  if (distance <= optMax) return 1;
  const t = Math.min((distance - optMax) / Math.max(weapon.range - optMax, 1e-6), 1);
  return 1 - (1 - weapon.farFactor) * t ** weapon.farExponent;
}

/** Chance (0..1) that one shot hits. */
export function hitChance(weapon: WeaponDef, ctx: HitContext): number {
  let chance = weapon.accuracy * rangeAccuracyFactor(weapon, ctx.distance) * (ctx.accuracyMul ?? 1);
  if (ctx.distance > weapon.optimalRange[1]) chance *= ctx.longRangeAccuracyMul ?? 1;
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
  target.lastHitTick = world.tick;
  if (target.hp === 0) {
    target.diedAt = world.tick;
    target.path = [];
    target.moveTarget = null;
  }
}

export function distance(a: Combatant, b: Combatant): number {
  return Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
}

/** Count a timer down by dt; snaps tiny float leftovers to 0 so "2.5 s" means exactly 50 ticks. */
export function tickDown(value: number, dt: number): number {
  const next = value - dt;
  return next <= 1e-9 ? 0 : next;
}
