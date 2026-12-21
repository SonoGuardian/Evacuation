import { HINT_IDS, HINTS, type HintId } from '../data/hints';
import { HINTS_KEY } from '../data/uiSettings';
import { t } from '../i18n/en';
import { el } from './dom';
import { icon } from './theme/icons';

function loadSeen(): Set<HintId> {
  try {
    const raw = localStorage.getItem(HINTS_KEY);
    const ids = raw ? (JSON.parse(raw) as unknown[]) : [];
    return new Set(ids.filter((x): x is HintId => HINT_IDS.includes(x as HintId)));
  } catch {
    return new Set();
  }
}

/**
 * One-line coach marks, shown once each (remembered in the browser). Never blocks input: the
 * line sits under the top bar and ignores taps except its own "Got it" button.
 */
export class Hints {
  readonly seen = loadSeen();
  readonly root = el('div', 'coach hidden');
  private readonly text = el('span', 'coach__text');
  private timer = 0;

  constructor() {
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    const ok = el('button', 'coach__ok', t.help.hints.dismiss);
    ok.type = 'button';
    ok.addEventListener('pointerdown', (e) => e.preventDefault());
    ok.addEventListener('click', () => this.hide());
    this.root.append(icon('help'), this.text, ok);
  }

  show(id: HintId): void {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    try {
      localStorage.setItem(HINTS_KEY, JSON.stringify([...this.seen]));
    } catch {
      // session only
    }
    this.text.textContent = t.help.hints[id];
    this.root.classList.remove('hidden');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), HINTS.showSeconds * 1000);
  }

  hide(): void {
    this.root.classList.add('hidden');
  }

  destroy(): void {
    window.clearTimeout(this.timer);
  }
}
