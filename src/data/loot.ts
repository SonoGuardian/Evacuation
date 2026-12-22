import type { ContainerKind } from './containers';
import type { ResourceId } from './resources';

/**
 * Loot tables (TASK 8c). A container rolls ONE entry when the map is generated (or nothing, by
 * `emptyWeight`). `resource: 'ammo'` means magazines for a weapon class the squad carries, picked by
 * squad composition, so found ammo is always usable. Amounts are magazines or items.
 */
export interface LootEntry {
  /** `intel`: a map or radio log that reveals part of the map and tightens a hint circle (TASK 8d). */
  resource: ResourceId | 'ammo' | 'intel';
  min: number;
  max: number;
  weight: number;
}

export interface LootTable {
  /** Container kinds placed on this table's L slots (picked at random). */
  containers: readonly ContainerKind[];
  emptyWeight: number;
  entries: readonly LootEntry[];
}

const ammo = (min: number, max: number, weight: number): LootEntry => ({ resource: 'ammo', min, max, weight });
const kit = (min: number, max: number, weight: number): LootEntry => ({ resource: 'medkit', min, max, weight });
const intel = (weight: number): LootEntry => ({ resource: 'intel', min: 1, max: 1, weight });

export const LOOT_TABLES: Record<string, LootTable> = {
  house: { containers: ['cabinet', 'shelf'], emptyWeight: 6, entries: [ammo(1, 1, 2), kit(1, 1, 2)] },
  shop: { containers: ['shelf', 'crate'], emptyWeight: 4, entries: [ammo(1, 1, 3), kit(1, 1, 2)] },
  clinic: { containers: ['medcabinet', 'cabinet'], emptyWeight: 3, entries: [ammo(1, 1, 1), kit(1, 2, 5), intel(0.6)] },
  police: { containers: ['locker', 'crate'], emptyWeight: 3, entries: [ammo(1, 2, 6), kit(1, 1, 1), intel(1.2)] },
  supermarket: { containers: ['shelf', 'crate'], emptyWeight: 4, entries: [ammo(1, 2, 3), kit(1, 2, 3)] },
  warehouse: { containers: ['crate'], emptyWeight: 4, entries: [ammo(1, 2, 5), kit(1, 1, 1)] },
  school: { containers: ['locker', 'cabinet'], emptyWeight: 6, entries: [ammo(1, 1, 1), kit(1, 1, 2), intel(1)] },
  outdoor: { containers: ['trunk'], emptyWeight: 6, entries: [ammo(1, 1, 2), kit(1, 1, 1)] },
  dumpster: { containers: ['dumpster'], emptyWeight: 8, entries: [ammo(1, 1, 1), kit(1, 1, 1)] },
};

export function getLootTable(id: string): LootTable {
  const table = LOOT_TABLES[id];
  if (!table) throw new Error(`Unknown loot table: ${id}`);
  return table;
}
