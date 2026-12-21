import { INTEL } from '../data/intel';
import { SIM_CONFIG } from '../data/sim';
import type { World } from '../sim/world';
import { el } from './dom';
import { eventText } from './eventText';

/**
 * The last few event lines (DOM). Lines disappear INTEL.logSeconds of sim time after their event,
 * so they stay readable while paused. Narrow screens show only the newest line (CSS).
 */
export class EventLog {
  readonly root = el('div', 'event-log');
  private lastKey = '';

  update(world: World): void {
    const maxAge = INTEL.logSeconds * SIM_CONFIG.ticksPerSecond;
    const recent = world.events.filter((e) => world.tick - e.tick <= maxAge).slice(-INTEL.logLines);
    const key = recent.map((e) => e.seq).join(',');
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.root.replaceChildren(...recent.map((e) => el('div', `event-line ev-${e.type}`, eventText(world, e))));
  }
}
