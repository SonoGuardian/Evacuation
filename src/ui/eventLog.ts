import { isLogEvent } from '../data/events';
import { HUD } from '../data/hud';
import { INTEL } from '../data/intel';
import { SIM_CONFIG } from '../data/sim';
import { t } from '../i18n/en';
import type { ViewRequests } from '../input/viewRequests';
import { DISPLAY_PREFS } from '../render/displayPrefs';
import type { World } from '../sim/world';
import { el, setText } from './dom';
import { eventText } from './eventText';
import { type LogLine, groupLog } from './viewmodels/hudVM';
import { type LogFilter, withVoices } from './viewmodels/voiceLogVM';

/**
 * Event log (DOM). Collapsed: up to HUD.logLines grouped lines from the last INTEL.logSeconds of
 * sim time (readable while paused). Tap to expand the last HUD.logExpandedLines, tap again to close.
 * Important barks are merged in as "Callsign: line" (TASK 12c); expanded, a Voices chip filters to
 * them. The collapsed lines are a polite live region. Names are set as text, never as HTML.
 */
export class EventLog {
  readonly root = el('div', 'event-log');
  private readonly lines = el('div', 'event-lines');
  private readonly bar = el('div', 'event-bar');
  private readonly toggle = el('button', 'event-toggle');
  private readonly voicesChip = el('button', 'event-chip');
  private expanded = false;
  private filter: LogFilter = 'all';
  private lastKey = '';

  constructor(private readonly view: ViewRequests) {
    this.lines.setAttribute('role', 'log');
    this.lines.setAttribute('aria-live', 'polite');
    this.lines.setAttribute('aria-label', t.hud.logTitle);
    for (const b of [this.toggle, this.voicesChip]) {
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => e.preventDefault());
    }
    this.toggle.addEventListener('click', () => {
      this.expanded = !this.expanded;
      if (!this.expanded) this.filter = 'all';
      this.lastKey = '';
      this.toggle.blur();
    });
    this.voicesChip.addEventListener('click', () => {
      this.filter = this.filter === 'voices' ? 'all' : 'voices';
      this.lastKey = '';
      this.voicesChip.blur();
    });
    setText(this.voicesChip, t.hud.logVoices);
    this.lines.addEventListener('click', () => this.toggle.click());
    this.bar.append(this.voicesChip, this.toggle);
    this.root.append(this.lines, this.bar);
  }

  update(world: World): void {
    const maxAgeTicks = this.expanded ? null : INTEL.logSeconds * SIM_CONFIG.ticksPerSecond;
    const limit = this.expanded ? HUD.logExpandedLines : HUD.logLines;
    const plain = groupLog(world.events, (e) => eventText(world, e), { tick: world.tick, maxAgeTicks, limit });
    const showVoices = DISPLAY_PREFS.barkLog && DISPLAY_PREFS.barks !== 'off';
    const filter = this.expanded && showVoices ? this.filter : 'all';
    const lines = withVoices(plain, this.view.voices, { tick: world.tick, maxAgeTicks, limit, filter, showVoices });
    const any = world.events.some((e) => isLogEvent(e.type)) || (showVoices && this.view.voices.length > 0);
    const key = `${this.expanded}|${filter}|${showVoices}|${any}|${lines.map((l) => `${l.key}:${l.count}`).join(',')}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.root.classList.toggle('expanded', this.expanded);
    this.root.classList.toggle('hidden', !any);
    this.lines.replaceChildren(...lines.map(lineEl));
    setText(this.toggle, this.expanded ? t.hud.logLess : t.hud.logMore(HUD.logExpandedLines));
    this.toggle.setAttribute('aria-expanded', String(this.expanded));
    this.voicesChip.hidden = !showVoices;
    this.voicesChip.setAttribute('aria-pressed', String(filter === 'voices'));
  }
}

function lineEl(l: LogLine): HTMLElement {
  const line = el('div', `event-line ev-${l.type}`, l.text);
  if (l.count > 1) line.append(el('span', 'event-count num', ` ${t.hud.logCount(l.count)}`));
  return line;
}
