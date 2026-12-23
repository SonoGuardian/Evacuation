import { CARRY, itemKg } from '../data/load';
import type { GearId } from '../data/items';
import { RESOURCE_IDS, type Resources, ammoResource, getResource, resourcesWeight } from '../data/resources';
import type { SoldierState } from './run/types';
import { type Unit, isAlive } from './unit';
import type { World } from './world';

/**
 * Carry weight (TASK 13c), kilograms. The squad shares one load: total capacity of the living
 * soldiers against everything they carry (loadouts, the run pack, the mission haul).
 */

/** Per-soldier carry data, fixed for the mission (magazines are counted live). */
export interface CarryState {
  capacityKg: number;
  /** Base kit + weapon + worn gear (not magazines). */
  kitKg: number;
  /** Gear the soldier wears (dropped in their cache on death). */
  gear: GearId[];
}

/** Carrying capacity of a run soldier: role base + Toughness above 5 + rank. */
export function soldierCapacity(s: Pick<SoldierState, 'role' | 'attributes' | 'rank'>): number {
  const tough = Math.max(0, s.attributes.toughness - CARRY.toughnessBase);
  return CARRY.capacityKg[s.role] + tough * CARRY.toughnessKgPerPoint + s.rank * CARRY.rankKg;
}

/** Worn gear ids of an equipment set (weapon excluded). */
export function wornGear(s: Pick<SoldierState, 'equipment'>): GearId[] {
  const out: GearId[] = [];
  const e = s.equipment;
  for (const id of [e.armor, ...e.utility]) if (id && !(id in CARRY.weaponKg)) out.push(id as GearId);
  return out;
}

export function carryOf(s: Pick<SoldierState, 'role' | 'attributes' | 'rank' | 'equipment'>, weaponId: Unit['weaponId']): CarryState {
  const gear = wornGear(s);
  const kitKg = CARRY.baseKitKg + CARRY.weaponKg[weaponId] + gear.reduce((a, id) => a + itemKg(id), 0);
  return { capacityKg: soldierCapacity(s), kitKg, gear };
}

/** Weight of one magazine of this weapon. */
export function magKg(weaponId: Unit['weaponId']): number {
  return getResource(ammoResource(weaponId)).weightKg;
}

/** Loadout: kit + gear + spare magazines + the loaded one. */
export function loadoutTotal(unit: Unit): number {
  return unit.carry.kitKg + (unit.spareMags + 1) * magKg(unit.weaponId);
}

export function capacityTotal(world: World): number {
  let kg = 0;
  for (const u of world.units) if (isAlive(u)) kg += u.carry.capacityKg;
  return kg;
}

/** The run pack carried along: fixed part (setup) plus the field medkits still unused. */
export function packWeight(world: World): number {
  return world.packKg + (world.medkits ?? 0) * getResource('medkit').weightKg;
}

/** Mission haul: everything picked up this mission and not in a magazine. */
export function haulWeight(world: World): number {
  return resourcesWeight(world.stash) + world.foundGear.reduce((a, id) => a + itemKg(id), 0);
}

export function loadTotal(world: World): number {
  let kg = packWeight(world) + haulWeight(world);
  for (const u of world.units) if (isAlive(u)) kg += loadoutTotal(u);
  return kg;
}

/** Load as a fraction of capacity (0 with nobody alive). */
export function loadFraction(world: World): number {
  const cap = capacityTotal(world);
  return cap > 0 ? loadTotal(world) / cap : 0;
}

/** Kilograms the squad can still pick up. */
export function haulCapacity(world: World): number {
  return Math.max(0, capacityTotal(world) - loadTotal(world));
}

/** Weight of a set of resources (re-export for callers that only need sim). */
export function weightOf(r: Partial<Resources>): number {
  return resourcesWeight(r);
}

/** Resource ids heaviest first (ties by id), the order excess haul is dropped in. */
export const DROP_ORDER = [...RESOURCE_IDS].sort((a, b) => getResource(b).weightKg - getResource(a).weightKg || (a < b ? -1 : 1));
