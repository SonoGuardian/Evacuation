import { type LoadLevel, itemKg } from '../../data/load';
import { RESOURCE_IDS, type ResourceId, getResource } from '../../data/resources';
import { t } from '../../i18n/en';
import { encumbranceFactors, loadLevel } from '../../sim/encumbrance';
import { capacityTotal, haulCapacity, loadFraction, loadTotal, loadoutTotal, packWeight } from '../../sim/load';
import { isAlive } from '../../sim/unit';
import { type World, soldierOf } from '../../sim/world';

/** In-mission load chip and sheet (TASK 13g). Null when the mission does not track weight. */

const kg = (n: number) => Math.round(n * 10) / 10;

export interface LoadChip {
  text: string;
  level: LoadLevel;
  label: string;
}

export function loadChip(world: World): LoadChip | null {
  if (!world.carryWeight) return null;
  const level = loadLevel(loadFraction(world));
  const used = Math.round(loadTotal(world));
  const cap = Math.round(capacityTotal(world));
  return { text: t.base.load.chip(used, cap), level, label: t.base.load.chipLabel(t.base.load.levels[level], used, cap) };
}

export interface HaulRow {
  id: ResourceId;
  name: string;
  count: number;
  kg: number;
  banked: boolean;
}

export interface LoadSheet {
  total: string;
  free: string;
  level: LoadLevel;
  levelLabel: string;
  effect: string;
  soldiers: { name: string; text: string }[];
  pack: string;
  haul: HaulRow[];
  gear: { name: string; kg: number }[];
}

export function loadSheet(world: World, itemName: (id: string) => string): LoadSheet | null {
  if (!world.carryWeight) return null;
  const L = t.base.load;
  const f = loadFraction(world);
  const level = loadLevel(f);
  const e = encumbranceFactors(f);
  return {
    total: L.total(kg(loadTotal(world)), kg(capacityTotal(world))),
    free: L.free(kg(haulCapacity(world))),
    level,
    levelLabel: L.levels[level],
    effect: L.effect(Math.round((1 - e.speed) * 100), Math.round((e.noise - 1) * 100)),
    soldiers: world.units.filter(isAlive).map((u) => ({ name: soldierOf(world, u)?.callsign ?? '', text: L.soldierLine(kg(loadoutTotal(u)), kg(u.carry.capacityKg)) })),
    pack: `${kg(packWeight(world))} kg`,
    haul: RESOURCE_IDS.filter((id) => world.stash[id] > 0).map((id) => ({
      id,
      name: t.resources[id].short,
      count: world.stash[id],
      kg: kg(world.stash[id] * getResource(id).weightKg),
      banked: getResource(id).banked,
    })),
    gear: world.foundGear.map((g) => ({ name: itemName(g), kg: itemKg(g) })),
  };
}
