import { GEAR_IDS, type ItemId } from './items';
import { RESOURCE_IDS, type ResourceId } from './resources';

/**
 * How resources and items look in inventory grids (TASK 15c). Display data only: icon key (an entry of
 * the UI icon set, drawn procedurally), tier 1-3 (pips and border pattern), category (filters, doll
 * slots), sort order, and for resources the stack size of one grid cell.
 */
export type InvCategory = 'ammo' | 'medical' | 'material' | 'food' | 'intel' | 'body' | 'weaponMod' | 'feet' | 'utility' | 'weapon' | 'head';

export interface ItemDisplay {
  icon: string;
  tier: 1 | 2 | 3;
  category: InvCategory;
  order: number;
}

export interface ResourceDisplay extends ItemDisplay {
  /** Units per grid cell (the Storage grid shows ceil(cap / stackSize) cells per resource). */
  stackSize: number;
}

export const RESOURCE_DISPLAY: Record<ResourceId, ResourceDisplay> = {
  'ammo.rifle': { icon: 'ammo', tier: 1, category: 'ammo', order: 10, stackSize: 4 },
  'ammo.dmr': { icon: 'ammo', tier: 1, category: 'ammo', order: 11, stackSize: 4 },
  'ammo.pdw': { icon: 'ammo', tier: 1, category: 'ammo', order: 12, stackSize: 4 },
  medkit: { icon: 'medkit', tier: 2, category: 'medical', order: 20, stackSize: 2 },
  scrap: { icon: 'scrap', tier: 1, category: 'material', order: 30, stackSize: 5 },
  parts: { icon: 'parts', tier: 2, category: 'material', order: 31, stackSize: 4 },
  rations: { icon: 'rations', tier: 1, category: 'food', order: 40, stackSize: 5 },
  intel: { icon: 'intel', tier: 3, category: 'intel', order: 50, stackSize: 5 },
};

export const ITEM_DISPLAY: Record<ItemId, ItemDisplay> = {
  rifle: { icon: 'target', tier: 1, category: 'weapon', order: 1 },
  dmr: { icon: 'target', tier: 2, category: 'weapon', order: 2 },
  pdw: { icon: 'target', tier: 1, category: 'weapon', order: 3 },
  'vest-light': { icon: 'soldier', tier: 1, category: 'body', order: 60 },
  'vest-heavy': { icon: 'soldier', tier: 2, category: 'body', order: 61 },
  suppressor: { icon: 'noise', tier: 2, category: 'weaponMod', order: 70 },
  scope: { icon: 'target', tier: 2, category: 'weaponMod', order: 71 },
  'ext-mag': { icon: 'ammo', tier: 1, category: 'weaponMod', order: 72 },
  'boots-quiet': { icon: 'sneak', tier: 1, category: 'feet', order: 80 },
  'field-bandage': { icon: 'medkit', tier: 2, category: 'utility', order: 90 },
};

/** Gear (unique items) shown in storage and packs. */
export const DISPLAY_GEAR_IDS: readonly ItemId[] = GEAR_IDS;
export const DISPLAY_RESOURCE_IDS: readonly ResourceId[] = RESOURCE_IDS;

/** Minimum cells of grids (TASK 15d/15e). */
export const GRID = { gearMinCells: 12, packMinCells: 24, columnsPhone: 6, columnsWide: 8 };
