import type { WaveConfig } from '../data/finalMission';
import type { ObjectiveConfig, ObjectiveType } from '../data/objectives';
import { stepHold } from './holdObjective';
import { type TilePos, type Vec2, tileCenter } from './types';
import { pushEvent } from './events';
import { isAlive } from './unit';
import type { World } from './world';

/** The case to retrieve. `pos` follows the carrier while carried. */
export interface ObjectiveItem {
  pos: Vec2;
  carriedBy: number | null;
}

/** Live objective state. Plain data inside the World. */
export interface ObjectiveState {
  type: ObjectiveType;
  radius: number;
  holdSeconds: number;
  searchSeconds: number;
  /** Extraction zone center tile (reach/retrieve), null for clear. */
  zone: TilePos | null;
  /** Item (retrieve only). */
  item: ObjectiveItem | null;
  /** Reach/retrieve: seconds all living soldiers have been in the zone without a break.
   *  Hold: total seconds with at least one living soldier in the zone (never resets). */
  holdTimer: number;
  /** Seconds a soldier has been searching the item spot without a break. */
  searchTimer: number;
  /** ObjectiveReady was reported for the current hold countdown. */
  readyAnnounced: boolean;
  /** Hold missions: wave schedule and the next wave to spawn. */
  hold: { waves: readonly WaveConfig[]; nextWave: number; waveMinDistance: number } | null;
  complete: boolean;
}

const EPS = 1e-9;

export function createObjectiveState(cfg: ObjectiveConfig): ObjectiveState {
  return {
    type: cfg.type,
    radius: cfg.type === 'clear' ? 0 : cfg.radius,
    holdSeconds: cfg.type === 'clear' ? 0 : cfg.type === 'hold' ? cfg.durationSeconds : cfg.holdSeconds,
    searchSeconds: cfg.type === 'retrieve' ? cfg.searchSeconds : 0,
    zone: null,
    item: null,
    holdTimer: 0,
    searchTimer: 0,
    readyAnnounced: false,
    hold: cfg.type === 'hold' ? { waves: cfg.waves, nextWave: 0, waveMinDistance: cfg.waveMinDistance } : null,
    complete: false,
  };
}

/** Advance pickup/hold timers and mark the objective complete. Called once per tick after movement. */
export function stepObjective(world: World, dt: number): void {
  const o = world.objective;
  if (o.complete) return;
  if (o.type === 'clear') {
    o.complete = world.zombies.length > 0 && !world.zombies.some(isAlive);
    return;
  }
  if (o.type === 'hold') {
    stepHold(world, o, dt);
    return;
  }
  if (o.type === 'retrieve' && !stepItem(world, o, dt)) {
    o.holdTimer = 0;
    return;
  }
  if (readyToExtract(world) && allLivingInZone(world)) {
    o.holdTimer += dt;
    if (o.holdTimer >= o.holdSeconds - EPS) o.complete = true;
  } else {
    o.holdTimer = 0;
  }
}

/** Handles search/pickup/drop. Returns true while the item is being carried. */
function stepItem(world: World, o: ObjectiveState, dt: number): boolean {
  const item = o.item;
  if (!item) return false;
  if (item.carriedBy !== null) {
    const carrier = world.units.find((u) => u.id === item.carriedBy);
    if (carrier && isAlive(carrier)) {
      item.pos = { ...carrier.pos };
      return true;
    }
    // Carrier died: the case drops where they fell.
    if (carrier) item.pos = { ...carrier.pos };
    item.carriedBy = null;
    o.searchTimer = 0;
    return false;
  }
  const searcher = world.units.find((u) => isAlive(u) && within(u.pos, item.pos, o.radius));
  if (!searcher) {
    o.searchTimer = 0;
    return false;
  }
  o.searchTimer += dt;
  if (o.searchTimer >= o.searchSeconds - EPS) {
    item.carriedBy = searcher.id;
    item.pos = { ...searcher.pos };
    o.searchTimer = 0;
    pushEvent(world, 'ItemPickedUp', { unitId: searcher.id });
    return true;
  }
  return false;
}

/** Every condition for extraction except standing in the zone: item carried (retrieve) and someone alive. */
export function readyToExtract(world: World): boolean {
  const o = world.objective;
  if (o.type === 'clear' || o.type === 'hold' || !world.units.some(isAlive)) return false;
  return o.type === 'reach' || (o.item !== null && o.item.carriedBy !== null);
}

export function livingInZone(world: World): number {
  const zone = world.objective.zone;
  if (!zone) return 0;
  const c = tileCenter(zone);
  return world.units.filter((u) => isAlive(u) && within(u.pos, c, world.objective.radius)).length;
}

function allLivingInZone(world: World): boolean {
  const alive = world.units.filter(isAlive).length;
  return alive > 0 && livingInZone(world) === alive;
}

function within(a: Vec2, b: Vec2, r: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= r + EPS;
}
