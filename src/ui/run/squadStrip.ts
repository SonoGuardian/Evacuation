import { t } from '../../i18n/en';
import { roleColor } from '../../render/palette';
import type { RunState } from '../../sim/run/types';
import { openSheet } from '../components/sheet';
import { cssColor, el } from '../dom';
import { icon } from '../theme/icons';
import { HP_PIPS, squadStripVM } from '../viewmodels/squadStripVM';
import { squadPanel } from './squadPanel';

/**
 * Compact squad strip for the run map (TASK 15b): role badges with HP pips and a wounded mark, the
 * squad load chip and the medkit count in one row. Tap opens the squad sheet read-only; editing
 * happens on the Briefing.
 */
export function squadStrip(run: RunState): HTMLElement {
  const vm = squadStripVM(run);
  const S = t.flow.strip;
  const b = el('button', 'squad-strip');
  b.type = 'button';
  const parts: string[] = [];
  for (const s of vm.soldiers) {
    const item = el('span', `squad-strip__soldier${s.wounded ? ' is-wounded' : ''}`);
    item.style.setProperty('--role', cssColor(roleColor(s.role as Parameters<typeof roleColor>[0])));
    const badge = el('span', 'squad-badge', s.roleLetter);
    badge.setAttribute('aria-hidden', 'true');
    const pips = el('span', 'squad-strip__pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < HP_PIPS; i++) pips.append(el('i', i < s.hpPips ? 'is-on' : ''));
    item.append(badge, pips);
    if (s.wounded) item.append(icon('heart', 'icon squad-strip__wound'));
    b.append(item);
    parts.push(s.label);
  }
  const chips = el('span', 'squad-strip__chips');
  if (vm.load) {
    const load = el('span', `squad-strip__chip load-chip--${vm.load.level}`);
    load.append(icon('weight'), el('span', 'num', `${vm.load.kg}/${vm.load.cap}`), el('span', 'squad-strip__level', t.base.load.levels[vm.load.level]));
    chips.append(load);
    parts.push(vm.load.text);
  }
  const med = el('span', 'squad-strip__chip');
  med.append(icon('medkit'), el('span', 'num', String(vm.medkits)));
  chips.append(med);
  b.append(chips, icon('chevron', 'icon squad-strip__chev'));
  parts.push(vm.medkitsText);
  b.setAttribute('aria-label', `${S.open}: ${parts.join('; ')}`);
  b.addEventListener('click', () => openSheet(t.run.squad.title, squadPanel(run, null)));
  return b;
}
