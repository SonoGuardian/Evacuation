import type { ContainerKind } from '../data/containers';
import { RESOURCE_IDS, type ResourceId } from '../data/resources';
import { SIM_CONFIG } from '../data/sim';
import type { Container } from './containers';
import { exploredShare } from './explore';
import { carriedCount } from './objective';
import { addTimeline } from './report';
import { tileOf } from './types';
import { isAlive } from './unit';
import type { World } from './world';

/**
 * Exploration part of the mission report (TASK 8h). Plain, bounded and written only by the sim.
 * Phases: `exfil` once the objective items are in hand (retrieve/collect), else `interior` while any
 * living soldier stands inside a building, else `approach`.
 */
export interface ExploreReport {
  exploredPct: number;
  buildingsEntered: number;
  buildingsTotal: number;
  containersSearched: number;
  containersTotal: number;
  lootByResource: Partial<Record<ResourceId, number>>;
  /** Items found per container kind ("most loot came from car trunks"). */
  lootBySource: Partial<Record<ContainerKind, number>>;
  doorsOpened: number;
  reinforcementGroups: number;
  /** Mission second of the first sighting, or null. */
  timeToFirstContact: number | null;
  /** Seconds spent in each phase. */
  timePhases: { approach: number; interior: number; exfil: number };
}

export function createExploreReport(buildingsTotal: number, containersTotal: number): ExploreReport {
  return {
    exploredPct: 0,
    buildingsEntered: 0,
    buildingsTotal,
    containersSearched: 0,
    containersTotal,
    lootByResource: {},
    lootBySource: {},
    doorsOpened: 0,
    reinforcementGroups: 0,
    timeToFirstContact: null,
    timePhases: { approach: 0, interior: 0, exfil: 0 },
  };
}

const seconds = (tick: number) => Math.round((tick / SIM_CONFIG.ticksPerSecond) * 10) / 10;
const DT = 1 / SIM_CONFIG.ticksPerSecond;

/** A container was opened: count its items by resource and by container kind. */
export function reportLoot(world: World, c: Container): void {
  const e = world.report.explore;
  e.containersSearched++;
  let items = 0;
  for (const id of RESOURCE_IDS) {
    const n = c.contents[id] ?? 0;
    if (n <= 0) continue;
    e.lootByResource[id] = (e.lootByResource[id] ?? 0) + n;
    items += n;
  }
  if (items > 0) {
    e.lootBySource[c.kind] = (e.lootBySource[c.kind] ?? 0) + items;
    addTimeline(world, { kind: 'Loot', value: items });
  }
}

export function reportBuildingEntered(world: World): void {
  world.report.explore.buildingsEntered++;
  addTimeline(world, { kind: 'BuildingEntered' });
}

export function reportReinforcements(world: World, size: number): void {
  world.report.explore.reinforcementGroups++;
  addTimeline(world, { kind: 'Reinforcements', value: size });
}

export function reportContact(world: World): void {
  const e = world.report.explore;
  if (e.timeToFirstContact === null) e.timeToFirstContact = seconds(world.tick);
}

/** Once per tick: phase time, doors; explored share once a second (it scans the map). */
export function stepExploreReport(world: World): void {
  const e = world.report.explore;
  const o = world.objective;
  const exfil = o.need > 0 && carriedCount(o) >= o.need;
  const inside = world.units.some((u) => {
    if (!isAlive(u)) return false;
    const t = tileOf(u.pos);
    return world.map.buildingId[t.y * world.map.width + t.x] >= 0;
  });
  const phase = exfil ? 'exfil' : inside ? 'interior' : 'approach';
  e.timePhases[phase] = Math.round((e.timePhases[phase] + DT) * 100) / 100;
  e.doorsOpened = world.stats.doorsOpened;
  if ((world.tick + 1) % SIM_CONFIG.ticksPerSecond === 0 || world.outcome) e.exploredPct = Math.round(exploredShare(world) * 100);
}
