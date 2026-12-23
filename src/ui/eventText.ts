import { isLogEvent } from '../data/events';
import { LOAD_LEVELS } from '../data/load';
import { t } from '../i18n/en';
import type { GameEvent } from '../sim/events';
import { resourceList } from './resourceText';
import { type World, findUnit, findZombie, soldierOf } from '../sim/world';

/** One log line for a sim event, e.g. "Rook is hit". */
export function eventText(world: World, e: GameEvent): string {
  const unit = e.unitId !== undefined ? findUnit(world, e.unitId) : undefined;
  const name = (unit && soldierOf(world, unit)?.callsign) ?? '';
  switch (e.type) {
    case 'Contact': {
      const z = e.zombieId !== undefined ? findZombie(world, e.zombieId) : undefined;
      return t.events.Contact(z ? t.zombies[z.type] : '');
    }
    case 'ObjectiveReady':
      return t.events.ObjectiveReady;
    case 'Looted': {
      const c = e.containerId !== undefined ? world.containers[e.containerId] : undefined;
      return t.events.Looted(name, c ? t.containers[c.kind] : '', resourceList(c?.contents ?? {}));
    }
    case 'TooHeavy':
      return t.events.TooHeavy(name, Number(e.params?.left ?? 0));
    case 'LoadChanged':
      return t.events.LoadChanged(t.base.load.levels[LOAD_LEVELS[Number(e.params?.level ?? 0)] ?? 'light']);
    case 'LootDropped':
      return t.events.LootDropped(name, Number(e.params?.kg ?? 0).toFixed(1));
    default:
      return isLogEvent(e.type) ? t.events[e.type](name) : '';
  }
}

/** Where the camera should go for this event (the zombie for Contact, else the soldier). */
export function eventFocus(world: World, e: GameEvent) {
  const z = e.zombieId !== undefined ? findZombie(world, e.zombieId) : undefined;
  if (e.type === 'Contact' && z) return z.pos;
  const u = e.unitId !== undefined ? findUnit(world, e.unitId) : undefined;
  return u?.pos ?? z?.pos ?? null;
}
