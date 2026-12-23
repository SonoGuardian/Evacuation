import { resourceList } from '../resourceText';
import { t } from '../../i18n/en';
import { disclosure } from '../components/card';
import { uiButton } from '../components/button';
import { toast } from '../components/toast';
import { copyText } from '../run/runStore';
import { openRunSheet } from '../run/runSheet';
import { buildMissionEnd, summaryText } from '../viewmodels/missionReport';
import type { MissionEndInput } from '../viewmodels/missionInput';
import { mapRecap } from './mapRecap';
import { awards, insights, rewards, squad, tiles, verdict } from './sections';
import { timelineChart } from './timelineChart';

export interface MissionEndActions {
  primary: { label: string; onPress: () => void };
  secondary: { label: string; onPress: () => void }[];
}

const R = t.report;

export function prefersReducedMotion(): boolean {
  return document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Mission end screen (TASK 7c): story first (verdict, 4 tiles, awards, squad), details on demand
 * (timeline, map, insights, supplies). Two columns from 900 px; one column with collapsed
 * timeline/map on phones. The primary action is sticky at the bottom.
 */
export function missionEndScreen(input: MissionEndInput, actions: MissionEndActions): HTMLElement {
  const vm = buildMissionEnd(input);
  const root = document.createElement('div');
  root.className = `me-screen me-screen--${vm.tone}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', vm.title);
  const page = document.createElement('div');
  page.className = 'me-page';
  const left = document.createElement('div');
  left.className = 'me-col me-col--story';
  const right = document.createElement('div');
  right.className = 'me-col me-col--details';
  const wide = window.matchMedia('(min-width: 900px)').matches;

  left.append(verdict(vm), tiles(vm.tiles));
  const aw = awards(vm);
  if (aw) left.append(aw);
  const run = input.run?.after;
  left.append(squad(vm.squad, run ? (id) => openRunSheet(run, null, id, run.fallen.some((f) => f.soldier.id === id)) : undefined));

  const ins = insights(vm.insights);
  if (vm.tone === 'failed' && ins) right.append(ins);
  right.append(
    disclosure(R.timeline.title, timelineChart(vm.timeline, vm.tone === 'failed'), wide),
    disclosure(R.map.title, mapRecap(input), wide),
  );
  if (vm.tone !== 'failed' && ins) right.append(ins);
  if (vm.rewards) right.append(rewards(vm.rewards, prefersReducedMotion()));
  if (input.haul) {
    const h = input.haul;
    const box = document.createElement('section');
    box.className = 'shelter-debrief';
    const line = document.createElement('p');
    line.textContent = t.base.missionEnd.haul(h.carriedKg, h.leftKg);
    box.append(line);
    const banked = resourceList(h.banked);
    if (banked) {
      const b = document.createElement('p');
      b.textContent = `${t.base.missionEnd.banked}: ${banked}`;
      box.append(b);
    }
    right.append(box);
  }
  page.append(left, right);

  const footer = document.createElement('footer');
  footer.className = 'me-footer';
  const secondary = document.createElement('div');
  secondary.className = 'me-footer__secondary';
  const copy = (text: string) => () => {
    void copyText(text, footer).then((ok) => toast(ok ? R.actions.copied : R.actions.copyFailed));
  };
  secondary.append(
    uiButton({ label: R.actions.copySummary, icon: 'copy', onPress: copy(summaryText(vm)) }).el,
    uiButton({ label: R.actions.copySeed, icon: 'copy', onPress: copy(String(vm.seed)) }).el,
    ...actions.secondary.map((a) => uiButton({ label: a.label, onPress: a.onPress }).el),
  );
  const primary = uiButton({ label: actions.primary.label, variant: 'primary', onPress: actions.primary.onPress, className: 'me-primary' });
  primary.el.dataset.autofocus = '';
  footer.append(secondary, primary.el);
  root.append(page, footer);
  requestAnimationFrame(() => primary.el.focus({ preventScroll: true }));
  return root;
}
