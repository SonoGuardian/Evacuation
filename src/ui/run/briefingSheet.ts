import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import type { RunAction, RunNode, RunState } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { riskRow } from '../components/card';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { areaLabel, briefingWarnings } from '../viewmodels/runVM';
import { briefingIntel } from '../../sim/run/lootEstimate';
import { rewardText } from './rewardText';

export type RunDispatch = (a: RunAction | RunAction[]) => void;

/**
 * Node details in a sheet. For the current layer it has the way in (Start mission / Make camp /
 * Open the cache); future nodes are read-only, for planning. `onDismiss` runs when closed without
 * choosing (the briefing phase uses it to go Back).
 */
export function briefingSheet(run: RunState, node: RunNode, canChoose: boolean, dispatch: RunDispatch, onDismiss?: () => void): void {
  const U = t.run.ui;
  const body = el('div', 'run-brief');
  const rows: [string, HTMLElement | string][] = [];
  if (node.mission) {
    const m = node.mission;
    rows.push([t.run.briefing.objective, t.run.objectives[m.objective]]);
    const risk = el('span', 'run-brief-risk');
    risk.append(riskRow(node.risk, U.riskLabel(node.risk)), document.createTextNode(` ${U.riskLabel(node.risk)}`));
    rows.push([t.run.map.risk, risk]);
    rows.push([t.run.briefing.hostiles, `${t.run.map.zombies(...m.zombieBand)}${m.runners > 0 ? `, ${t.run.briefing.runners(m.runners)}` : ''}`]);
    const area = areaLabel(node);
    if (area) rows.push([t.report.map.title, area]);
  }
  if (node.reward) rows.push([t.run.briefing.reward, rewardText(node.reward)]);
  if (node.mission) {
    const B = t.run.briefing;
    const intel = briefingIntel(node.mission);
    if (intel.buildings.length) rows.push([B.buildings, intel.buildings.map((id) => B.buildingTypes[id] ?? id).join(', ')]);
    rows.push([B.loot, B.lootBand[intel.loot]]);
  }
  const dl = el('dl', 'run-brief-rows');
  for (const [k, v] of rows) {
    const dd = el('dd');
    if (typeof v === 'string') dd.textContent = v;
    else dd.append(v);
    dl.append(el('dt', '', k), dd);
  }
  body.append(dl);
  const note = node.kind === 'final' ? t.run.briefing.finalText : node.kind === 'camp' ? t.run.map.campText : node.kind === 'cache' ? t.run.map.cacheText : t.run.briefing.silentHint(RUN.silentShotsThreshold);
  body.append(el('p', 'run-note', note));
  if (node.mission?.objective === 'retrieve') body.append(el('p', 'run-note', t.run.briefing.retrieveHint));
  if (node.mission?.objective === 'collect') body.append(el('p', 'run-note', t.run.briefing.collectHint));
  if (node.mission && node.kind !== 'final') body.append(el('p', 'run-note', t.run.briefing.lootHint));
  if (node.mission && canChoose) {
    const warnings = briefingWarnings(run);
    const box = el('div', warnings.length ? 'run-warnings' : 'run-warnings run-warnings--ok');
    if (warnings.length === 0) box.append(el('p', '', U.noWarnings));
    for (const w of warnings) {
      const p = el('p');
      p.append(icon('warning'), document.createTextNode(w));
      box.append(p);
    }
    body.append(box);
  }
  let chose = false;
  if (canChoose) {
    const actions = el('div', 'ui-actions');
    const back = uiButton({ label: U.back, icon: 'back', onPress: () => sheet.close() });
    const go = uiButton({
      label: node.mission ? U.startMission : (U.go[node.kind] ?? U.open),
      variant: 'primary',
      onPress: () => {
        chose = true;
        sheet.close();
        const choose: RunAction = { type: 'ChooseNode', nodeId: node.id };
        dispatch(node.mission ? (run.phase === 'briefing' ? [{ type: 'StartMission' }] : [choose, { type: 'StartMission' }]) : [choose]);
      },
    });
    go.el.dataset.autofocus = '';
    actions.append(back.el, go.el);
    body.append(actions);
  }
  const title = node.mission ? `${t.run.nodeKinds[node.kind]}: ${t.run.objectives[node.mission.objective]}` : t.run.nodeKinds[node.kind];
  const sheet = openSheet(title, body, () => {
    if (!chose) onDismiss?.();
  });
}
