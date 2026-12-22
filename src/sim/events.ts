import { reportContact } from './reportExplore';
import { addTimeline, type TimelineKind } from './report';
import { EVENT_LOG, type GameEventType } from '../data/events';
import { isOutOfAmmo } from './soldierAi';
import { isAlive } from './unit';
import { squadSees } from './visibility';
import { findZombie, type World } from './world';

export interface GameEvent {
  /** Increasing number, unique per world (lets UI find events it has not handled yet). */
  seq: number;
  tick: number;
  type: GameEventType;
  unitId?: number;
  zombieId?: number;
  containerId?: number;
}

/** Record an event; the buffer keeps only the last EVENT_LOG.bufferSize. */
export function pushEvent(world: World, type: GameEventType, ids: { unitId?: number; zombieId?: number; containerId?: number } = {}): void {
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
    pushEvent(world, 'Contact', { zombieId: z.id });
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

/** Last hit tick per soldier, from the event buffer. */
export function lastHitTicks(events: readonly GameEvent[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const e of events) if ((e.type === 'SoldierHit' || e.type === 'SoldierDown') && e.unitId !== undefined) out.set(e.unitId, e.tick);
  return out;
}
