import type { StatModifiers } from './modifiers';
import type { RoleId } from './roles';
import type { WeaponId } from './weapons';

/**
 * Equipment (TASK 11c). Items are referenced by id (no durability). Weapons are the role weapons and
 * not swappable yet. Names and descriptions in i18n (enSoldier.items).
 */
export type ItemSlot = 'weapon' | 'armor' | 'utility';
export type GearId = 'vest-light' | 'vest-heavy' | 'suppressor' | 'scope' | 'ext-mag' | 'boots-quiet' | 'field-bandage';
export type ItemId = WeaponId | GearId;

export interface ItemDef {
  id: ItemId;
  slot: ItemSlot;
  /** Icon name from src/ui/icons.ts. */
  icon: string;
  modifiers: StatModifiers;
  requiresRank?: number;
  /** Only these roles may equip it. */
  roles?: readonly RoleId[];
}

export const ITEMS: Record<ItemId, ItemDef> = {
  rifle: { id: 'rifle', slot: 'weapon', icon: 'target', modifiers: {} },
  dmr: { id: 'dmr', slot: 'weapon', icon: 'target', modifiers: {} },
  pdw: { id: 'pdw', slot: 'weapon', icon: 'target', modifiers: {} },
  'vest-light': { id: 'vest-light', slot: 'armor', icon: 'soldier', modifiers: { damageTakenPct: -0.12, speedPct: -0.03 } },
  'vest-heavy': { id: 'vest-heavy', slot: 'armor', icon: 'soldier', modifiers: { damageTakenPct: -0.22, speedPct: -0.08, footstepNoisePct: 0.04 } },
  suppressor: { id: 'suppressor', slot: 'utility', icon: 'noise', modifiers: { weaponNoiseMul: 0.55, damageMul: 0.92 } },
  scope: { id: 'scope', slot: 'utility', icon: 'target', modifiers: { rangeTiles: 1.5, longRangeAccuracyPct: 0.04 } },
  'ext-mag': { id: 'ext-mag', slot: 'utility', icon: 'ammo', modifiers: { magazinePct: 0.25, reloadPct: 0.06 } },
  'boots-quiet': { id: 'boots-quiet', slot: 'utility', icon: 'sneak', modifiers: { footstepNoisePct: -0.2 } },
  'field-bandage': { id: 'field-bandage', slot: 'utility', icon: 'medkit', modifiers: { medkitChannelSec: -1 }, roles: ['medic'] },
};

export const GEAR_IDS = (Object.keys(ITEMS) as ItemId[]).filter((id) => ITEMS[id].slot !== 'weapon') as GearId[];

export function getItem(id: ItemId): ItemDef {
  return ITEMS[id];
}
