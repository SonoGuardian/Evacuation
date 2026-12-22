import { reportContact } from './reportExplore';
import { addTimeline, type TimelineKind } from './report';
import { type Bearing, EVENT_LOG, type GameEventType } from '../data/events';
import { isOutOfAmmo } from './soldierAi';
import { isAlive } from './unit';
import { soldierSees, squadSees } from './visibility';
import { findZombie, type World } from './world';

export interface GameEvent {
  /** Increasing number, unique per world (lets UI find events it has not handled yet). */
  seq: number;
  tick: number;
  type: GameEventType;
  unitId?: number;
  zombieId?: number;
  containerId?: number;
  /** Small extra data (TASK 12a): Contact `bearing`, CommandApplied `kind`, SearchDone `found`, SoldierDown `victimId`. */
  params?: Record<string, string | number>;
}

export type EventIds = { unitId?: number; zombieId?: number; containerId?: number; params?: Record<string, string | number> };

/** Record an event; the buffer keeps only the last EVENT_LOG.bufferSize. */
export function pushEvent(world: World, type: GameEventType, ids: EventIds = {}): void {
  world.events.push({ seq: world.eventSeq++, tick: world.tick, type, ...ids });
  const extra = world.events.length - EVENT_LOG.bufferSize;
  if (extra > 0) world.events.splice(0, extra);
  if (TIMELINE_EVENTS.has(type)) {
    const zombieType = ids.zombieId !== undefined ? findZombie(world, ids.zombieId)?.type : undefined;
    addTimeline(world, { kind: type as TimelineKind, unitId: ids.unitId, ...(zombieType ? { zombieType } : {}) });
  }
}

/** HUD events that are also report milestones (casualties are added by the report itself). */
const TIMELINE_EVENTS: ReadonlySet<GameEventType> = new Set(['Contact', 'OutOfAmmo', 'ItemPickedUp', 'ObjectiveReady']);

/**
 * Events that come from watching state rather than from a single action: first sighting of each
 * zombie, a soldier running dry, the extraction countdown starting. Called once per tick.
 */
export function stepEvents(world: World): void {
  for (const z of world.zombies) {
    if (z.spotted || !isAlive(z) || !squadSees(world, z.pos)) continue;
    z.spotted = true;
    reportContact(world);
    const spotter = nearestSeeing(world, z.pos);
    pushEvent(world, 'Contact', spotter ? { zombieId: z.id, unitId: spotter.id, params: { bearing: bearingOf(z.pos.x - spotter.pos.x, z.pos.y - spotter.pos.y) } } : { zombieId: z.id });
  }
  for (const u of world.units) {
    if (!isAlive(u) || u.outOfAmmoReported || !isOutOfAmmo(u)) continue;
    u.outOfAmmoReported = true;
    pushEvent(world, 'OutOfAmmo', { unitId: u.id });
  }
  const o = world.objective;
  if (o.holdTimer > 0 && !o.readyAnnounced) {
    o.readyAnnounced = true;
    pushEvent(world, 'ObjectiveReady');
  } else if (o.holdTimer === 0) {
    o.readyAnnounced = false;
  }
}

/** The living soldier nearest to `pos` who can see it (the one who calls the contact). */
function nearestSeeing(world: World, pos: { x: number; y: number }) {
  let best: (typeof world.units)[number] | null = null;
  let bestD = Infinity;
  for (const u of world.units) {
    if (!isAlive(u) || !soldierSees(world, u, pos)) continue;
    const d = (u.pos.x - pos.x) ** 2 + (u.pos.y - pos.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = u;
    }
  }
  return best;
}

const TAN_22_5 = Math.SQRT2 - 1;

/**
 * Compass bearing of a tile delta (TASK 12a). Screen up (-y) is north. Sectors are 45 degrees wide and
 * centred on the 8 directions. No trigonometry (stays exact across engines): a delta exactly on a
 * sector edge (22.5 degrees off an axis) counts as the axis direction. (0, 0) is N.
 */
export function bearingOf(dx: number, dy: number): Bearing {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const ns: Bearing = dy > 0 ? 'S' : 'N';
  const ew: Bearing = dx < 0 ? 'W' : 'E';
  if (ax <= ay * TAN_22_5) return ns;
  if (ay <= ax * TAN_22_5) return ew;
  return `${ns}${ew}` as Bearing;
}

/** Last hit tick per soldier, from the event buffer. */
export function lastHitTicks(events: readonly GameEvent[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const e of events) if ((e.type === 'SoldierHit' || e.type === 'SoldierDown') && e.unitId !== undefined) out.set(e.unitId, e.tick);
  return out;
}
