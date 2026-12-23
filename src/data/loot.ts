import type { ContainerKind } from './containers';
import type { GearId } from './items';
import type { ResourceId } from './resources';

/**
 * Loot tables (TASK 8c). A container rolls ONE entry when the map is generated (or nothing, by
 * `emptyWeight`). `resource: 'ammo'` means magazines for a weapon class the squad carries, picked by
 * squad composition, so found ammo is always usable. Amounts are magazines or items.
 */
export interface LootEntry {
  /** `map`: a map or radio log that reveals part of the map and tightens a hint circle (TASK 8d). */
  resource: ResourceId | 'ammo' | 'map' | 'item';
  /** `item` entries (TASK 11c): one piece of gear picked from this pool. */
  items?: readonly GearId[];
  min: number;
  max: number;
  weight: number;
}

export interface LootTable {
  /** Container kinds placed on this table's L slots (picked at random). */
  containers: readonly ContainerKind[];
  emptyWeight: number;
  entries: readonly LootEntry[];
  /**
   * Materials (TASK 13b): a second, independent roll for banked resources. Only rolled in shelter runs,
   * so single missions and base-less runs keep their TASK 8 loot exactly.
   */
  materials?: { emptyWeight: number; entries: readonly LootEntry[] };
}

const ammo = (min: number, max: number, weight: number): LootEntry => ({ resource: 'ammo', min, max, weight });
const kit = (min: number, max: number, weight: number): LootEntry => ({ resource: 'medkit', min, max, weight });
const intel = (weight: number): LootEntry => ({ resource: 'map', min: 1, max: 1, weight });
const gear = (weight: number, items: readonly GearId[]): LootEntry => ({ resource: 'item', items, min: 1, max: 1, weight });

/** Gear pools (TASK 11c): low weight everywhere, higher in police, clinic and warehouse. */
const ANY_GEAR: readonly GearId[] = ['vest-light', 'suppressor', 'scope', 'ext-mag', 'boots-quiet'];
const POLICE_GEAR: readonly GearId[] = ['vest-light', 'vest-heavy', 'suppressor', 'scope', 'ext-mag'];
const CLINIC_GEAR: readonly GearId[] = ['field-bandage', 'field-bandage', 'vest-light'];
const WAREHOUSE_GEAR: readonly GearId[] = ['boots-quiet', 'ext-mag', 'vest-heavy', 'scope'];

const mat = (resource: ResourceId, min: number, max: number, weight: number): LootEntry => ({ resource, min, max, weight });

export const LOOT_TABLES: Record<string, LootTable> = {
  house: { containers: ['cabinet', 'shelf'], emptyWeight: 6, entries: [ammo(1, 1, 2), kit(1, 1, 2), gear(0.2, ANY_GEAR)], materials: { emptyWeight: 1, entries: [mat('scrap', 2, 4, 4), mat('rations', 1, 2, 2), mat('parts', 1, 1, 2)] } },
  shop: { containers: ['shelf', 'crate'], emptyWeight: 4, entries: [ammo(1, 1, 3), kit(1, 1, 2), gear(0.25, ANY_GEAR)], materials: { emptyWeight: 1, entries: [mat('rations', 2, 4, 4), mat('scrap', 1, 3, 2), mat('parts', 1, 2, 1)] } },
  clinic: { containers: ['medcabinet', 'cabinet'], emptyWeight: 3, entries: [ammo(1, 1, 1), kit(1, 2, 5), intel(0.6), gear(0.8, CLINIC_GEAR)], materials: { emptyWeight: 2, entries: [mat('parts', 1, 2, 2), mat('scrap', 1, 2, 1), mat('intel', 1, 1, 1)] } },
  police: { containers: ['locker', 'crate'], emptyWeight: 3, entries: [ammo(1, 2, 6), kit(1, 1, 1), intel(1.2), gear(1.2, POLICE_GEAR)], materials: { emptyWeight: 1, entries: [mat('parts', 2, 4, 4), mat('intel', 1, 3, 3), mat('scrap', 1, 2, 1)] } },
  supermarket: { containers: ['shelf', 'crate'], emptyWeight: 4, entries: [ammo(1, 2, 3), kit(1, 2, 3), gear(0.25, ANY_GEAR)], materials: { emptyWeight: 1, entries: [mat('rations', 2, 5, 5), mat('scrap', 1, 2, 1), mat('parts', 1, 1, 1)] } },
  warehouse: { containers: ['crate'], emptyWeight: 4, entries: [ammo(1, 2, 5), kit(1, 1, 1), gear(1, WAREHOUSE_GEAR)], materials: { emptyWeight: 1, entries: [mat('scrap', 3, 5, 4), mat('parts', 2, 3, 3)] } },
  school: { containers: ['locker', 'cabinet'], emptyWeight: 6, entries: [ammo(1, 1, 1), kit(1, 1, 2), intel(1), gear(0.2, ANY_GEAR)], materials: { emptyWeight: 2, entries: [mat('intel', 1, 2, 3), mat('rations', 1, 2, 2), mat('scrap', 1, 2, 1)] } },
  outdoor: { containers: ['trunk'], emptyWeight: 6, entries: [ammo(1, 1, 2), kit(1, 1, 1), gear(0.15, ANY_GEAR)], materials: { emptyWeight: 2, entries: [mat('scrap', 2, 4, 4), mat('parts', 1, 2, 2)] } },
  dumpster: { containers: ['dumpster'], emptyWeight: 8, entries: [ammo(1, 1, 1), kit(1, 1, 1)], materials: { emptyWeight: 2, entries: [mat('scrap', 1, 3, 3), mat('parts', 1, 1, 1)] } },
};

export function getLootTable(id: string): LootTable {
  const table = LOOT_TABLES[id];
  if (!table) throw new Error(`Unknown loot table: ${id}`);
  return table;
}
