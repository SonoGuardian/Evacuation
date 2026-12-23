import { t } from '../../i18n/en';
import type { RunState } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { disclosure, riskRow, sectionTitle } from '../components/card';
import { toast } from '../components/toast';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { openRunSheet } from './runSheet';
import { journey, resourceCurves, runEndVM } from '../viewmodels/runVM';
import { curvesChart } from './curvesChart';
import { copyText, loadRunLogs } from './runStore';
import { table } from './phaseScreens';
import { debriefSection } from '../base/debrief';

export interface RunEndActions {
  newRun: () => void;
  sameSeed: () => void;
  menu: () => void;
  /** Shelter runs (13g): back to the shelter hub after the debrief. */
  shelter?: () => void;
}

/** Run end: headline + summary, journey, resource curves, survivors and the fallen, totals, actions. */
export function runEndScreen(run: RunState, actions: RunEndActions): HTMLElement {
  const E = t.run.endUi;
  const vm = runEndVM(run);
  const root = el('div', `run-screen run-end run-end--${vm.won ? 'won' : 'lost'}`);
  const column = el('div', 'run-column');
  const main = el('main', 'run-main');
  const head = el('header', 'me-verdict');
  const h = el('h2');
  h.append(icon(vm.won ? 'flag' : 'kia'), document.createTextNode(vm.headline));
  head.append(h, el('p', '', vm.summary));
  main.append(head);
  if (run.settlement) main.append(debriefSection(run.settlement));

  main.append(sectionTitle(E.journey));
  const strip = el('ol', 'run-journey');
  for (const step of journey(run)) {
    const li = el('li', `run-journey__step run-journey__step--${step.outcome}`);
    const top = el('span', 'run-journey__icon');
    top.append(icon(step.outcome === 'failed' ? 'kia' : step.icon));
    li.append(top, el('span', 'run-journey__label', step.label));
    if (step.risk > 0) li.append(riskRow(step.risk, t.run.ui.riskLabel(step.risk)));
    li.append(el('span', 'run-journey__outcome', E.outcome[step.outcome]));
    strip.append(li);
  }
  main.append(strip);

  const curves = resourceCurves(run);
  if (curves.length > 1) main.append(sectionTitle(E.curves), curvesChart(curves));

  main.append(sectionTitle(E.roster));
  const roster = el('ul', 'run-roll');
  if (vm.survivors.length === 0) roster.append(el('li', 'muted', E.nobody));
  for (const s of vm.survivors) {
    const li = el('li');
    li.append(sheetLink(s.callsign, () => openRunSheet(run, null, s.id)), el('span', 'muted', s.line));
    roster.append(li);
  }
  main.append(roster);
  if (vm.fallen.length > 0) {
    main.append(sectionTitle(E.memorial));
    const memorial = el('ul', 'run-roll run-roll--fallen');
    for (const f of vm.fallen) {
      const li = el('li');
      const name = sheetLink(f.callsign, () => openRunSheet(run, null, f.id, true), true);
      li.append(name, el('span', 'muted', f.line), el('span', 'muted', f.where));
      memorial.append(li);
    }
    main.append(memorial);
  }
  main.append(disclosure(E.totals, table([[t.run.end.seed, run.seed], ...vm.totals])));

  const advanced = el('div', 'ui-actions');
  advanced.append(
    uiButton({
      label: t.run.end.copyLog,
      icon: 'copy',
      onPress: () => {
        const text = JSON.stringify({ run: run.log, recentRuns: loadRunLogs() }, null, 2);
        void copyText(text, advanced).then((ok) => toast(ok ? t.run.end.copied : t.report.actions.copyFailed));
      },
    }).el,
  );
  main.append(disclosure(E.advanced, advanced));

  const footer = el('div', 'run-footer');
  const secondary = el('div', 'run-footer__secondary');
  const home = run.provisioned && actions.shelter;
  if (!home) secondary.append(uiButton({ label: E.sameSeed, onPress: actions.sameSeed }).el);
  secondary.append(
    uiButton({ label: E.copySeed, icon: 'copy', onPress: () => void copyText(run.seed, footer).then((ok) => toast(ok ? t.report.actions.copied : t.report.actions.copyFailed)) }).el,
    uiButton({ label: t.run.end.menu, onPress: actions.menu }).el,
  );
  const primary = home
    ? uiButton({ label: t.base.debrief.back, icon: 'shelter', variant: 'primary', onPress: actions.shelter! })
    : uiButton({ label: t.run.end.newRun, variant: 'primary', onPress: actions.newRun });
  footer.append(secondary, primary.el);
  column.append(main, footer);
  root.append(column);
  return root;
}

/** A name that opens the character sheet (TASK 11e). */
function sheetLink(callsign: string, open: () => void, fallen = false): HTMLElement {
  const b = el('button', 'sheet-link');
  b.type = 'button';
  b.setAttribute('aria-label', t.soldier.sheet.openSheet(callsign));
  if (fallen) b.append(icon('kia'));
  b.append(el('strong', '', callsign));
  b.addEventListener('click', open);
  return b;
}
