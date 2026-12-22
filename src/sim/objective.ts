import type { WaveConfig } from '../data/finalMission';
import type { ObjectiveConfig, ObjectiveType } from '../data/objectives';
import { stepHold } from './holdObjective';
import { type TilePos, type Vec2, tileCenter } from './types';
import { pushEvent } from './events';
import { isAlive } from './unit';
import { squadSees } from './visibility';
import type { World } from './world';

/** Approximate position shown to the player: a circle centred at target + offset (TASK 8d). */
export interface Hint {
  offset: Vec2;
  radius: number;
}

/** An item to pick up (retrieve: the case; collect: one component). `pos` follows the carrier. */
export interface ObjectiveItem {
  pos: Vec2;
  carriedBy: number | null;
  /** Seconds a soldier has been searching this item's spot without a break. */
  searchTimer: number;
  /** Shown until a soldier sees the item; null = position known. */
  hint: Hint | null;
}

/** Live objective state. Plain data inside the World. */
export interface ObjectiveState {
  type: ObjectiveType;
  radius: number;
  holdSeconds: number;
  searchSeconds: number;
  /** Extraction zone center tile (reach/retrieve/collect/hold), null for clear. */
  zone: TilePos | null;
  /** Reach: the zone is only hinted until seen. */
  zoneHint: Hint | null;
  /** Items to pick up (retrieve: 1, collect: `of`). */
  items: ObjectiveItem[];
  /** Items that must be carried to extract (retrieve 1, collect `count`). */
  need: number;
  /** Reach/retrieve/collect: seconds all living soldiers have been in the zone without a break.
   *  Hold: total seconds with at least one living soldier in the zone (never resets). */
  holdTimer: number;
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
    searchSeconds: cfg.type === 'retrieve' || cfg.type === 'collect' ? cfg.searchSeconds : 0,
    zone: null,
    zoneHint: null,
    items: [],
    need: cfg.type === 'retrieve' ? 1 : cfg.type === 'collect' ? cfg.count : 0,
    holdTimer: 0,
    readyAnnounced: false,
    hold: cfg.type === 'hold' ? { waves: cfg.waves, nextWave: 0, waveMinDistance: cfg.waveMinDistance } : null,
    complete: false,
  };
}

/** Advance pickup/hold timers and mark the objective complete. Called once per tick after movement. */
export function stepObjective(world: World, dt: number): void {
  const o = world.objective;
  if (o.complete) return;
  stepHints(world);
  if (o.type === 'clear') {
    o.complete = world.zombies.length > 0 && !world.zombies.some(isAlive);
    return;
  }
  if (o.type === 'hold') {
    stepHold(world, o, dt);
    return;
  }
  for (const item of o.items) stepItem(world, o, item, dt);
  if (readyToExtract(world) && allLivingInZone(world)) {
    o.holdTimer += dt;
    if (o.holdTimer >= o.holdSeconds - EPS) o.complete = true;
  } else {
    o.holdTimer = 0;
  }
}

/** A hint disappears once a living soldier sees its target. */
function stepHints(world: World): void {
  const o = world.objective;
  for (const item of o.items) if (item.hint && squadSees(world, item.pos)) item.hint = null;
  if (o.zoneHint && o.zone && squadSees(world, tileCenter(o.zone))) o.zoneHint = null;
}

/** Search / pick up / drop one item. */
function stepItem(world: World, o: ObjectiveState, item: ObjectiveItem, dt: number): void {
  if (item.carriedBy !== null) {
    const carrier = world.units.find((u) => u.id === item.carriedBy);
    if (carrier && isAlive(carrier)) {
      item.pos = { ...carrier.pos };
      return;
    }
    // Carrier died: the item drops where they fell.
    if (carrier) item.pos = { ...carrier.pos };
    item.carriedBy = null;
    item.searchTimer = 0;
    return;
  }
  const searcher = world.units.find((u) => isAlive(u) && within(u.pos, item.pos, o.radius));
  if (!searcher) {
    item.searchTimer = 0;
    return;
  }
  item.searchTimer += dt;
  if (item.searchTimer >= o.searchSeconds - EPS) {
    item.carriedBy = searcher.id;
    item.pos = { ...searcher.pos };
    item.searchTimer = 0;
    item.hint = null;
    pushEvent(world, 'ItemPickedUp', { unitId: searcher.id });
  }
}

/** Items currently carried by living soldiers. */
export function carriedCount(o: ObjectiveState): number {
  return o.items.filter((i) => i.carriedBy !== null).length;
}

/** The furthest-along item search in progress (0..1), or 0. */
export function searchProgress(o: ObjectiveState): number {
  if (o.searchSeconds <= 0) return 0;
  return Math.max(0, ...o.items.filter((i) => i.carriedBy === null).map((i) => i.searchTimer / o.searchSeconds));
}

/** Every condition for extraction except standing in the zone: items carried and someone alive. */
export function readyToExtract(world: World): boolean {
  const o = world.objective;
  if (o.type === 'clear' || o.type === 'hold' || !world.units.some(isAlive)) return false;
  return carriedCount(o) >= o.need;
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

/** Centre of a hint circle around a target. */
export function hintCenter(target: Vec2, hint: Hint): Vec2 {
  return { x: target.x + hint.offset.x, y: target.y + hint.offset.y };
}
