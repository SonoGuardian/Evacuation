import { t } from '../../i18n/en';
import type { RunState } from '../../sim/run/types';
import { bar } from '../components/bar';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { squadSummary } from '../viewmodels/runVM';
import type { SheetDispatch } from './runSheet';
import { type SoldierExtra, squadPanel } from './squadPanel';
import { squadStrip } from './squadStrip';
import { topBar } from '../components/topBar';
import { loadBase } from '../base/baseStore';
import { openStorage } from '../base/storageScreen';

export interface RunLayout {
  root: HTMLElement;
  main: HTMLElement;
  footer: HTMLElement;
}

/**
 * Run screen frame: content, a sticky footer for the primary action, and the squad: a sidebar on
 * wide screens, a summary strip that opens a bottom sheet on narrow ones.
 */
export function runLayout(run: RunState, prev: RunState | null, extra?: SoldierExtra, dispatch?: SheetDispatch, compact = false): RunLayout {
  const root = el('div', `run-screen${compact ? ' run-screen--compact' : ''}`);
  const column = el('div', 'run-column');
  const main = el('main', 'run-main');
  const footer = el('div', 'run-footer');
  // TASK 15f: shelter expeditions get the same top bar as the shelter (base stock is look-only here).
  if (run.banked !== undefined) {
    const base = loadBase().base;
    column.append(topBar({ title: t.inv.top.expedition, base, storage: (f) => openStorage({ base: () => base, dispatch: () => false }, f) }));
  }
  // TASK 15b: the run map has no squad panel, only the compact read-only strip.
  column.append(main, footer, compact ? squadStrip(run) : summaryStrip(run, prev, extra, dispatch));
  root.append(column);
  if (!compact) {
    const side = el('aside', 'run-side');
    side.append(squadPanel(run, prev, extra, dispatch));
    root.append(side);
  }
  return { root, main, footer };
}

function summaryStrip(run: RunState, prev: RunState | null, extra?: SoldierExtra, dispatch?: SheetDispatch): HTMLElement {
  const S = t.run.ui.strip;
  const sum = squadSummary(run);
  const b = el('button', 'run-strip');
  b.type = 'button';
  b.setAttribute('aria-label', `${S.open}: ${S.alive(sum.alive)}, ${S.hp(sum.hpPct)}, ${S.mags(sum.mags)}, ${S.medkits(sum.medkits)}`);
  const item = (name: Parameters<typeof icon>[0], text: string) => {
    const s = el('span', 'run-strip__item');
    s.append(icon(name), el('span', 'num', text));
    return s;
  };
  const hp = el('span', 'run-strip__hp');
  hp.append(bar('hp', sum.hpPct, 100, S.hp(sum.hpPct)));
  b.append(item('soldier', S.alive(sum.alive)), hp, item('ammo', S.mags(sum.mags)), item('medkit', String(sum.medkits)), icon('chevron', 'icon run-strip__chev'));
  b.addEventListener('click', () => openSheet(t.run.squad.title, squadPanel(run, prev, extra, dispatch)));
  return b;
}
