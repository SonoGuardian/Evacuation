import { LOAD_LEVELS, itemKg } from '../data/load';
import type { GearId } from '../data/items';
import { RESOURCE_IDS, type ResourceId, type Resources, ammoResource, getResource } from '../data/resources';
import { getWeapon } from '../data/weapons';
import type { DropLootCommand } from './commands';
import type { Container } from './containers';
import { loadLevel } from './encumbrance';
import { pushEvent } from './events';
import { DROP_ORDER, capacityTotal, haulCapacity, haulWeight, loadFraction, loadTotal, weightOf } from './load';
import { buildingAt } from './map';
import { tileOf } from './types';
import { type Unit, isAlive } from './unit';
import type { World } from './world';

/**
 * The mission haul with carry weight (TASK 13c, shelter runs only). Searching takes contents one by
 * one while they fit; the rest stays (container `partial`). Loot can be dropped as a pile, and a
 * fallen soldier leaves a cache with their magazines and gear.
 */

const EPS = 1e-9;

/** Take what fits from a container. Returns what was taken (for the report and the event log). */
export function takeContents(world: World, unit: Unit, c: Container): Partial<Resources> {
  const own = ammoResource(unit.weaponId);
  const cap = getWeapon(unit.weaponId).spareMagazines;
  const fresh = c.kind !== 'pile' && c.kind !== 'cache';
  const taken: Partial<Resources> = {};
  const left: Partial<Resources> = {};
  let leftCount = 0;
  for (const id of RESOURCE_IDS) {
    const n = c.contents[id] ?? 0;
    const w = getResource(id).weightKg;
    for (let k = 0; k < n; k++) {
      if (haulCapacity(world) + EPS < w) {
        left[id] = (left[id] ?? 0) + 1;
        leftCount++;
        continue;
      }
      if (id === own && unit.spareMags < cap) {
        unit.spareMags++;
        unit.outOfAmmoReported = false;
      } else world.stash[id]++;
      if (fresh) world.found[id]++;
      taken[id] = (taken[id] ?? 0) + 1;
    }
  }
  const leftItems: GearId[] = [];
  for (const g of [...(c.item ? [c.item] : []), ...(c.items ?? [])]) {
    if (haulCapacity(world) + EPS >= itemKg(g)) world.foundGear.push(g);
    else {
      leftItems.push(g);
      leftCount++;
    }
  }
  if (leftCount > 0) {
    if (fresh && c.state === 'closed') world.loadStats.lootRefusedKg += weightOf(left) + leftItems.reduce((a, g) => a + itemKg(g), 0);
    c.state = 'partial';
    c.contents = left;
    c.item = leftItems[0] ?? null;
    c.items = leftItems.slice(1);
    pushEvent(world, 'TooHeavy', { unitId: unit.id, containerId: c.id, params: { left: leftCount } });
  } else {
    c.state = 'searched';
    c.contents = taken;
    c.item = null;
    c.items = [];
  }
  return taken;
}

/** Put resources and gear on the ground at a tile: into an open pile there, or a new one. */
function dropAt(world: World, x: number, y: number, kind: 'pile' | 'cache', res: Partial<Resources>, items: GearId[]): Container | null {
  const any = Object.values(res).some((n) => (n ?? 0) > 0) || items.length > 0;
  if (!any) return null;
  let c = kind === 'pile' ? world.containers.find((o) => o.kind === 'pile' && o.x === x && o.y === y && o.state !== 'searched') : undefined;
  if (!c) {
    c = { id: world.containers.length, x, y, kind, table: kind, buildingId: buildingAt(world.map, { x, y }), state: 'closed', contents: {}, intel: false, item: null, items: [] };
    world.containers.push(c);
  } else if (c.state === 'partial') c.state = 'closed';
  for (const [id, n] of Object.entries(res)) if ((n ?? 0) > 0) c.contents[id as ResourceId] = (c.contents[id as ResourceId] ?? 0) + (n ?? 0);
  for (const g of items) {
    if (c.item === null) c.item = g;
    else (c.items ??= []).push(g);
  }
  return c;
}

function leadSoldier(world: World, ids: readonly number[]): Unit | undefined {
  const alive = world.units.filter(isAlive);
  return alive.find((u) => ids.includes(u.id)) ?? alive[0];
}

/** DropLoot: leave `amount` of a hauled resource as a pile at the lead soldier's feet. */
export function applyDropLoot(world: World, cmd: DropLootCommand): void {
  if (!world.carryWeight) return;
  const lead = leadSoldier(world, cmd.unitIds);
  const n = Math.min(Math.max(0, Math.floor(cmd.amount)), world.stash[cmd.resourceId] ?? 0);
  if (!lead || n <= 0) return;
  world.stash[cmd.resourceId] -= n;
  const t = tileOf(lead.pos);
  dropAt(world, t.x, t.y, 'pile', { [cmd.resourceId]: n }, []);
  pushEvent(world, 'LootDropped', { unitId: lead.id, params: { kg: Math.round(n * getResource(cmd.resourceId).weightKg * 10) / 10 } });
}

/** A soldier fell this tick: their spare magazines and gear stay as a cache; excess haul is dropped. */
function dropKit(world: World, unit: Unit): void {
  const t = tileOf(unit.pos);
  dropAt(world, t.x, t.y, 'cache', { [ammoResource(unit.weaponId)]: unit.spareMags }, [...unit.carry.gear]);
  unit.spareMags = 0;
  if (capacityTotal(world) <= 0) return;
  const pile: Partial<Resources> = {};
  for (const id of DROP_ORDER) {
    while (loadTotal(world) > capacityTotal(world) + EPS && world.stash[id] > 0) {
      world.stash[id]--;
      pile[id] = (pile[id] ?? 0) + 1;
    }
  }
  const gear = [...world.foundGear].sort((a, b) => itemKg(b) - itemKg(a) || (a < b ? -1 : 1));
  const dropped: GearId[] = [];
  for (const g of gear) {
    if (loadTotal(world) <= capacityTotal(world) + EPS) break;
    world.foundGear.splice(world.foundGear.indexOf(g), 1);
    dropped.push(g);
  }
  dropAt(world, t.x, t.y, 'pile', pile, dropped);
}

/** Once per tick: kits of soldiers who fell this tick, and the LoadChanged event. */
export function stepLoad(world: World): void {
  if (!world.carryWeight) return;
  for (const u of world.units) if (u.diedAt === world.tick) dropKit(world, u);
  if (!world.units.some(isAlive)) return;
  const level = loadLevel(loadFraction(world));
  world.loadStats.ticks[LOAD_LEVELS.indexOf(level)]++;
  world.loadStats.haulPeakKg = Math.max(world.loadStats.haulPeakKg, Math.round(haulWeight(world) * 10) / 10);
  if (level !== world.loadLevel) {
    world.loadLevel = level;
    pushEvent(world, 'LoadChanged', { params: { level: LOAD_LEVELS.indexOf(level) } });
  }
}
