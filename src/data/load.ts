import type { GearId, ItemId } from './items';
import type { RoleId } from './roles';
import type { WeaponId } from './weapons';

/**
 * Carry weight (TASK 13c). Kilograms. Only shelter runs track weight: single missions and runs
 * without a base ignore it, so TASK 1-12 balance is unchanged there.
 */
export const CARRY = {
  /** Base carrying capacity per role. */
  capacityKg: { assault: 26, marksman: 24, medic: 25 } as Record<RoleId, number>,
  /** Extra capacity per Toughness point above `toughnessBase`. */
  toughnessKgPerPoint: 0.8,
  toughnessBase: 5,
  /** Extra capacity per rank. */
  rankKg: 1,
  /** Helmet, webbing, water, radio: everything a soldier always carries. */
  baseKitKg: 8,
  /** Weapon weights. Magazines weigh what their ammo resource weighs (src/data/resources.ts). */
  weaponKg: { rifle: 3.5, dmr: 4.5, pdw: 2 } as Record<WeaponId, number>,
  /** Gear weights (weapons are in weaponKg). */
  itemKg: {
    'vest-light': 3,
    'vest-heavy': 8,
    suppressor: 0.4,
    scope: 0.5,
    'ext-mag': 0.3,
    'boots-quiet': 1,
    'field-bandage': 0.5,
  } as Record<GearId, number>,
} as const;

export type LoadLevel = 'light' | 'normal' | 'heavy' | 'overloaded';
export const LOAD_LEVELS: readonly LoadLevel[] = ['light', 'normal', 'heavy', 'overloaded'];

/**
 * Encumbrance curve: load fraction (total / capacity) -> speed and footstep noise multipliers,
 * linear between the points. Above 1.0 the squad can't take more (pickups stop), so the last point
 * is also the worst case.
 */
export const ENCUMBRANCE = {
  points: [
    { fraction: 0, speed: 1, noise: 1 },
    { fraction: 0.6, speed: 1, noise: 1 },
    { fraction: 0.85, speed: 0.92, noise: 1.15 },
    { fraction: 1, speed: 0.82, noise: 1.35 },
  ],
  /** Upper bound of each level (inclusive), in order. Anything above the last is overloaded. */
  levels: [
    { level: 'light', upTo: 0.6 },
    { level: 'normal', upTo: 0.85 },
    { level: 'heavy', upTo: 1 },
  ] as readonly { level: LoadLevel; upTo: number }[],
} as const;

export function itemKg(id: ItemId): number {
  return (CARRY.itemKg as Record<string, number>)[id] ?? 0;
}
