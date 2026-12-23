/** Searchable containers (TASK 8c). Times in seconds. */
export type ContainerKind = 'crate' | 'cabinet' | 'medcabinet' | 'locker' | 'shelf' | 'trunk' | 'dumpster' | 'pile' | 'cache';

/** All kinds in a fixed order (report metrics refer to a kind by its index here). */
export const CONTAINER_KINDS: readonly ContainerKind[] = ['crate', 'cabinet', 'medcabinet', 'locker', 'shelf', 'trunk', 'dumpster', 'pile', 'cache'];

export interface ContainerDef {
  kind: ContainerKind;
  searchSeconds: number;
  /** Weight multipliers applied to the loot table's entries by resource kind. */
  bias: { ammo: number; medical: number };
}

export const CONTAINERS: Record<ContainerKind, ContainerDef> = {
  crate: { kind: 'crate', searchSeconds: 3, bias: { ammo: 1.4, medical: 0.8 } },
  cabinet: { kind: 'cabinet', searchSeconds: 3, bias: { ammo: 1, medical: 1 } },
  medcabinet: { kind: 'medcabinet', searchSeconds: 2.5, bias: { ammo: 0.3, medical: 2.5 } },
  locker: { kind: 'locker', searchSeconds: 3.5, bias: { ammo: 1.8, medical: 0.7 } },
  shelf: { kind: 'shelf', searchSeconds: 2.5, bias: { ammo: 0.9, medical: 1.1 } },
  trunk: { kind: 'trunk', searchSeconds: 3, bias: { ammo: 1.2, medical: 1 } },
  dumpster: { kind: 'dumpster', searchSeconds: 4, bias: { ammo: 0.8, medical: 0.6 } },
  // Made during a mission (TASK 13c), never rolled: a dropped pile and a fallen soldier's cache.
  pile: { kind: 'pile', searchSeconds: 1, bias: { ammo: 1, medical: 1 } },
  cache: { kind: 'cache', searchSeconds: 2, bias: { ammo: 1, medical: 1 } },
};

export const SEARCH = {
  /** A soldier searches from this distance (tiles, centre to centre): the container tile or next to it. */
  range: 1.5,
  /** Fraction of the map's wrecked cars that get a searchable trunk. */
  carTrunkShare: 0.35,
  /** Dumpsters per 100 sidewalk/street tiles next to buildings. */
  dumpstersPer100: 0.9,
} as const;
