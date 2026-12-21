import { findSoldier } from '../data/soldiers';
import { t } from '../i18n/en';
import type { GameEvent } from '../sim/events';
import { type World, findUnit, findZombie } from '../sim/world';

/** One log line for a sim event, e.g. "Rook is hit". */
export function eventText(world: World, e: GameEvent): string {
  const unit = e.unitId !== undefined ? findUnit(world, e.unitId) : undefined;
  const name = (unit && findSoldier(unit.soldierId)?.callsign) ?? '';
  switch (e.type) {
    case 'Contact': {
      const z = e.zombieId !== undefined ? findZombie(world, e.zombieId) : undefined;
      return t.events.Contact(z ? t.zombies[z.type] : '');
    }
    case 'ObjectiveReady':
      return t.events.ObjectiveReady;
    default:
      return t.events[e.type](name);
  }
}

/** Where the camera should go for this event (the zombie for Contact, else the soldier). */
export function eventFocus(world: World, e: GameEvent) {
  const z = e.zombieId !== undefined ? findZombie(world, e.zombieId) : undefined;
  if (e.type === 'Contact' && z) return z.pos;
  const u = e.unitId !== undefined ? findUnit(world, e.unitId) : undefined;
  return u?.pos ?? z?.pos ?? null;
}
