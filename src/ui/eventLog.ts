import { isLogEvent } from '../data/events';
import { HUD } from '../data/hud';
import { INTEL } from '../data/intel';
import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import type { World } from '../sim/world';
import { el, setText } from './dom';
import { eventText } from './eventText';
import { type LogLine, groupLog } from './viewmodels/hudVM';

/**
 * Event log (DOM). Collapsed: up to HUD.logLines grouped lines from the last INTEL.logSeconds of
 * sim time (readable while paused). Tap to expand the last HUD.logExpandedLines, tap again to close.
 * The collapsed lines are a polite live region.
 */
export class EventLog {
  readonly root = el('div', 'event-log');
  private readonly lines = el('div', 'event-lines');
  private readonly toggle = el('button', 'event-toggle');
  private expanded = false;
  private lastKey = '';

  constructor() {
    this.lines.setAttribute('role', 'log');
    this.lines.setAttribute('aria-live', 'polite');
    this.lines.setAttribute('aria-label', t.hud.logTitle);
    this.toggle.type = 'button';
    this.toggle.addEventListener('pointerdown', (e) => e.preventDefault());
    this.toggle.addEventListener('click', () => {
      this.expanded = !this.expanded;
      this.lastKey = '';
      this.toggle.blur();
    });
    this.lines.addEventListener('click', () => this.toggle.click());
    this.root.append(this.lines, this.toggle);
  }

  update(world: World): void {
    const lines = groupLog(world.events, (e) => eventText(world, e), {
      tick: world.tick,
      maxAgeTicks: this.expanded ? null : INTEL.logSeconds * SIM_CONFIG.ticksPerSecond,
      limit: this.expanded ? HUD.logExpandedLines : HUD.logLines,
    });
    const any = world.events.some((e) => isLogEvent(e.type));
    const key = `${this.expanded}|${any}|${lines.map((l) => `${l.key}:${l.count}`).join(',')}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.root.classList.toggle('expanded', this.expanded);
    this.root.classList.toggle('hidden', !any);
    this.lines.replaceChildren(...lines.map(lineEl));
    setText(this.toggle, this.expanded ? t.hud.logLess : t.hud.logMore(HUD.logExpandedLines));
    this.toggle.setAttribute('aria-expanded', String(this.expanded));
  }
}

function lineEl(l: LogLine): HTMLElement {
  const line = el('div', `event-line ev-${l.type}`, l.text);
  if (l.count > 1) line.append(el('span', 'event-count num', ` ${t.hud.logCount(l.count)}`));
  return line;
}
