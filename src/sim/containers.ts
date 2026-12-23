import { CONTAINERS, type ContainerKind, SEARCH } from '../data/containers';
import type { GearId } from '../data/items';
import { type LootEntry, getLootTable } from '../data/loot';
import { type ResourceId, type Resources, ammoResource, getResource } from '../data/resources';
import type { WeaponId } from '../data/weapons';
import type { GridMap } from './map';
import type { Rng } from './rng';

/**
 * A searchable container (TASK 8c). Contents are rolled when the map is generated, so the same seed
 * always hides the same loot; `searched` containers are empty.
 */
export interface Container {
  id: number;
  x: number;
  y: number;
  kind: ContainerKind;
  /** Loot table it rolled on (src/data/loot.ts). */
  table: string;
  /** Building it stands in, or -1 outdoors. */
  buildingId: number;
  /**
   * 'partial' (TASK 13c): searched, but some contents were too heavy to take; `contents` then holds
   * only what is left and it can be searched again.
   */
  state: 'closed' | 'partial' | 'searched';
  /** What it holds (kept after the search, as a record of what was found). */
  contents: Partial<Resources>;
  /** Holds intel (TASK 8d): reveals part of the map and tightens a hint when searched. */
  intel: boolean;
  /** A piece of gear (TASK 11c) that goes to the run armory on success, or null. */
  item: GearId | null;
  /** Piles and caches (TASK 13c): extra gear beyond `item`. */
  items?: GearId[];
}

/**
 * Containers for a generated map: every blueprint loot slot (kind from its building's loot table),
 * trunks on a share of the wrecked cars, and every dumpster. `squadWeapons` decides which ammo the
 * generic `ammo` entries become (one weapon per soldier, so common classes come up more often).
 */
export function createContainers(map: GridMap, rng: Rng, squadWeapons: readonly WeaponId[], fill = 1, shelter = false): Container[] {
  const out: Container[] = [];
  const add = (x: number, y: number, buildingId: number, tableId: string) => {
    const table = getLootTable(tableId);
    const kind = rng.pick(table.containers);
    const rolled = rollContents(rng, tableId, kind, squadWeapons);
    const kept = rng.chance(fill);
    const intel = kept && rolled === INTEL;
    const item = kept && isItemRoll(rolled) ? rolled.item : null;
    const contents: Partial<Resources> = kept && rolled !== INTEL && !isItemRoll(rolled) ? { ...rolled } : {};
    // Shelter runs (TASK 13b): a second roll for banked materials, after the TASK 8 roll so that roll is unchanged.
    if (shelter) for (const [id, n] of Object.entries(rollMaterials(rng, tableId))) if (kept) contents[id as ResourceId] = (contents[id as ResourceId] ?? 0) + (n ?? 0);
    out.push({ id: out.length, x, y, kind, table: tableId, buildingId, state: 'closed', contents, intel, item });
  };
  for (const m of map.markers) {
    if (m.kind !== 'loot') continue;
    const building = m.buildingId >= 0 ? map.buildings[m.buildingId] : undefined;
    add(m.x, m.y, m.buildingId, building?.lootTable ?? 'outdoor');
  }
  for (const p of map.props) {
    if (p.kind === 'car' && map.buildingId[p.y * map.width + p.x] < 0 && rng.chance(SEARCH.carTrunkShare)) add(p.x, p.y, -1, 'outdoor');
    else if (p.kind === 'dumpster') add(p.x, p.y, -1, 'dumpster');
  }
  return out;
}

/** Marker result of a roll that came up intel. */
export const INTEL: Partial<Resources> = Object.freeze({});

/** Result of a roll that came up a piece of gear (TASK 11c). */
export interface ItemRoll {
  item: GearId;
}

export function isItemRoll(r: Partial<Resources> | ItemRoll): r is ItemRoll {
  return 'item' in r;
}

/** Entry weight with the container kind's bias (intel is not biased). */
function biasedWeight(e: LootEntry, kind: ContainerKind): number {
  const bias = CONTAINERS[kind].bias;
  if (e.resource === 'map' || e.resource === 'item') return e.weight;
  if (e.resource !== 'ammo' && getResource(e.resource).banked) return e.weight;
  return e.weight * (e.resource === 'ammo' || getResource(e.resource).kind === 'ammo' ? bias.ammo : bias.medical);
}

/** One weighted roll on the table, biased by the container kind. Returns INTEL for an intel roll. */
export function rollContents(rng: Rng, tableId: string, kind: ContainerKind, squadWeapons: readonly WeaponId[]): Partial<Resources> | ItemRoll {
  const table = getLootTable(tableId);
  const weightOf = (e: LootEntry) => biasedWeight(e, kind);
  const total = table.emptyWeight + table.entries.reduce((s, e) => s + weightOf(e), 0);
  let roll = rng.next() * total;
  for (const e of table.entries) {
    roll -= weightOf(e);
    if (roll >= 0) continue;
    if (e.resource === 'map') return INTEL;
    if (e.resource === 'item') return e.items?.length ? { item: rng.pick(e.items) } : {};
    if (e.resource === 'ammo' && squadWeapons.length === 0) return {};
    const id: ResourceId = e.resource === 'ammo' ? ammoResource(rng.pick(squadWeapons)) : e.resource;
    return { [id]: rng.int(e.min, e.max) };
  }
  return {};
}

/** The materials roll of a table (empty when it has none). */
export function rollMaterials(rng: Rng, tableId: string): Partial<Resources> {
  const m = getLootTable(tableId).materials;
  if (!m) return {};
  const total = m.emptyWeight + m.entries.reduce((s, e) => s + e.weight, 0);
  let roll = rng.next() * total;
  for (const e of m.entries) {
    roll -= e.weight;
    if (roll < 0 && e.resource !== 'ammo' && e.resource !== 'map' && e.resource !== 'item') return { [e.resource]: rng.int(e.min, e.max) };
  }
  return {};
}

/** Expected number of items (magazines + medkits) in a container before fill (for loot estimates). */
export function expectedItems(tableId: string, kind: ContainerKind): number {
  const table = getLootTable(tableId);
  const weightOf = (e: LootEntry) => biasedWeight(e, kind);
  const total = table.emptyWeight + table.entries.reduce((s, e) => s + weightOf(e), 0);
  return table.entries.filter((e) => e.resource !== 'map' && e.resource !== 'item').reduce((s, e) => s + (weightOf(e) / total) * ((e.min + e.max) / 2), 0);
}

/** Expected loot of a whole map (sum over containers x fill): what the briefing's loot band is based on. */
export function expectedLoot(containers: readonly Container[], fill: number): number {
  return containers.reduce((s, c) => s + expectedItems(c.table, c.kind) * fill, 0);
}

export function containerAt(containers: readonly Container[], id: number): Container | undefined {
  return containers[id]?.id === id ? containers[id] : containers.find((c) => c.id === id);
}
