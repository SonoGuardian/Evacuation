import { reportLoot } from './reportExplore';
import { CONTAINERS, SEARCH } from '../data/containers';
import { type ResourceId, ammoResource, RESOURCE_IDS } from '../data/resources';
import { getWeapon } from '../data/weapons';
import { tickDown } from './combat';
import type { SearchCommand } from './commands';
import { type Container, containerAt } from './containers';
import { pushEvent } from './events';
import { applyIntel } from './explore';
import { takeContents } from './haul';
import { isWalkable } from './map';
import { findPath } from './pathfinding';
import { type TilePos, tileCenter, tileOf } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit } from './world';

/** Search in progress: walking to the container, then `left` seconds of searching. */
export interface SearchState {
  containerId: number;
  approaching: boolean;
  left: number;
  hpAtStart: number;
}

/** Close enough to search: on the container tile or next to it. */
export function inSearchRange(unit: Unit, c: Container): boolean {
  const centre = tileCenter({ x: c.x, y: c.y });
  return Math.hypot(unit.pos.x - centre.x, unit.pos.y - centre.y) <= SEARCH.range + 1e-9;
}

/** Start a search: walk next to the container, then search (see stepSearch). Searching is silent. */
export function applySearch(world: World, cmd: SearchCommand): void {
  const unit = findUnit(world, cmd.unitId);
  const c = containerAt(world.containers, cmd.containerId);
  if (!unit || !isAlive(unit) || !c || c.state === 'searched') return;
  unit.heal = null;
  unit.search = { containerId: c.id, approaching: true, left: CONTAINERS[c.kind].searchSeconds, hpAtStart: unit.hp };
  unit.stance = 'normal';
  unit.orderSpeedFactor = 1;
  if (inSearchRange(unit, c)) {
    unit.path = unit.path.slice(0, 1);
    unit.moveTarget = unit.path[0] ?? null;
    return;
  }
  const goal = searchSpot(world, unit, c);
  const path = goal ? findPath(world.map, tileOf(unit.pos), goal) : null;
  if (!goal || !path) {
    unit.search = null;
    return;
  }
  unit.path = path;
  unit.moveTarget = goal;
}

/** Nearest walkable tile (by straight distance from the unit) from which the container can be searched. */
function searchSpot(world: World, unit: Unit, c: Container): TilePos | null {
  let best: TilePos | null = null;
  let bestD = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = { x: c.x + dx, y: c.y + dy };
      if (!isWalkable(world.map, t.x, t.y)) continue;
      const d = Math.hypot(t.x + 0.5 - unit.pos.x, t.y + 0.5 - unit.pos.y) + (dx !== 0 && dy !== 0 ? 0.01 : 0);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
  }
  return best;
}

/** Once per tick after movement. A hit or a new order (path) interrupts and resets the timer. */
export function stepSearch(world: World, unit: Unit, dt: number): void {
  const s = unit.search;
  if (!s) return;
  const c = containerAt(world.containers, s.containerId);
  if (!c || c.state === 'searched') {
    unit.search = null;
    return;
  }
  if (s.approaching) {
    if (unit.path.length === 0) {
      if (!inSearchRange(unit, c)) {
        unit.search = null; // could not get there
        return;
      }
      s.approaching = false;
      s.hpAtStart = unit.hp;
    }
    return;
  }
  if (unit.path.length > 0 || unit.hp < s.hpAtStart) {
    unit.search = null;
    return;
  }
  s.left = tickDown(s.left, dt);
  if (s.left > 0) return;
  unit.search = null;
  openContainer(world, unit, c);
}

/**
 * Take a container's contents. Ammo for the searcher's own weapon fills their spare magazines up to
 * the loadout cap; everything else (and the overflow) goes to the mission stash.
 */
export function openContainer(world: World, unit: Unit, c: Container): void {
  if (world.carryWeight) {
    openWithWeight(world, unit, c);
    return;
  }
  c.state = 'searched';
  world.stats.containersSearched++;
  const us = world.report.unitStats[unit.id];
  if (us) us.searched = (us.searched ?? 0) + 1;
  const own = ammoResource(unit.weaponId);
  const cap = getWeapon(unit.weaponId).spareMagazines;
  for (const id of RESOURCE_IDS) {
    let n = c.contents[id] ?? 0;
    if (n <= 0) continue;
    world.found[id] += n;
    if (id === own) {
      const take = Math.min(n, Math.max(0, cap - unit.spareMags));
      unit.spareMags += take;
      if (take > 0) unit.outOfAmmoReported = false;
      n -= take;
    }
    world.stash[id as ResourceId] += n;
  }
  if (c.item) world.foundGear.push(c.item);
  reportLoot(world, c);
  pushEvent(world, 'Looted', { unitId: unit.id, containerId: c.id });
  const found = Object.values(c.contents).some((n) => (n ?? 0) > 0) || c.intel || c.item !== null;
  pushEvent(world, 'SearchDone', { unitId: unit.id, containerId: c.id, params: { found: found ? 1 : 0 } });
  if (c.intel) applyIntel(world, unit.id);
}

/** Shelter runs (TASK 13c): take what fits; a first search counts for stats, intel and the report. */
function openWithWeight(world: World, unit: Unit, c: Container): void {
  const first = c.state === 'closed' && c.kind !== 'pile' && c.kind !== 'cache';
  const item = c.item;
  const taken = takeContents(world, unit, c);
  if (first) {
    world.stats.containersSearched++;
    const us = world.report.unitStats[unit.id];
    if (us) us.searched = (us.searched ?? 0) + 1;
    reportLoot(world, { ...c, contents: taken });
  }
  pushEvent(world, 'Looted', { unitId: unit.id, containerId: c.id });
  const found = Object.values(taken).some((n) => (n ?? 0) > 0) || (first && c.intel) || (item !== null && c.item !== item);
  pushEvent(world, 'SearchDone', { unitId: unit.id, containerId: c.id, params: { found: found ? 1 : 0 } });
  if (first && c.intel) applyIntel(world, unit.id);
}
