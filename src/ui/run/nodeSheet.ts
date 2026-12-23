import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import type { RunAction, RunNode } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { riskRow } from '../components/card';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { nodeInfo } from '../viewmodels/nodeVM';

export type RunDispatch = (a: RunAction | RunAction[]) => void;

/** One `term: value` list from nodeInfo (shared by the node sheet and the Briefing's Mission section). */
export function nodeFacts(node: RunNode): HTMLElement {
  const n = nodeInfo(node);
  const N = t.flow.node;
  const rows: [string, HTMLElement | string][] = [];
  if (n.objective) {
    const o = el('span', 'node-fact');
    if (n.objectiveIcon) o.append(icon(n.objectiveIcon));
    o.append(document.createTextNode(n.objective));
    rows.push([t.run.briefing.objective, o]);
  }
  if (n.threat) {
    const r = el('span', 'run-brief-risk');
    r.append(riskRow(n.threat.pips, n.threat.text), document.createTextNode(` ${n.threat.text}`));
    rows.push([N.threat, r]);
  }
  if (n.hostiles) rows.push([N.hostiles, n.hostiles]);
  if (n.area) rows.push([t.report.map.title, n.area]);
  if (n.lengthText) rows.push([N.lengthLabel, n.lengthText]);
  if (n.buildings.length) rows.push([t.run.briefing.buildings, n.buildings.join(', ')]);
  if (n.loot) rows.push([N.loot, n.loot]);
  if (n.reward) rows.push([N.reward, n.reward]);
  const dl = el('dl', 'run-brief-rows');
  for (const [k, v] of rows) {
    const dd = el('dd');
    if (typeof v === 'string') dd.textContent = v;
    else dd.append(v);
    dl.append(el('dt', '', k), dd);
  }
  const wrap = el('div', 'node-facts');
  wrap.append(dl);
  for (const w of n.warnings) {
    const p = el('p', 'run-warning');
    p.append(icon('warning'), document.createTextNode(` ${w}`));
    wrap.append(p);
  }
  return wrap;
}

/**
 * Node details in a bottom sheet (TASK 15b). On the current layer a mission node has one primary
 * button, `Go to briefing` (squad setup happens there); camp and cache keep their own way in.
 * Future nodes are read-only, for planning.
 */
export function nodeSheet(node: RunNode, canChoose: boolean, dispatch: RunDispatch): void {
  const U = t.run.ui;
  const body = el('div', 'run-brief');
  body.append(nodeFacts(node));
  const note = node.kind === 'final' ? t.run.briefing.finalText : node.kind === 'camp' ? t.run.map.campText : node.kind === 'cache' ? t.run.map.cacheText : t.run.briefing.silentHint(RUN.silentShotsThreshold);
  body.append(el('p', 'run-note', note));
  if (node.mission?.objective === 'retrieve') body.append(el('p', 'run-note', t.run.briefing.retrieveHint));
  if (node.mission?.objective === 'collect') body.append(el('p', 'run-note', t.run.briefing.collectHint));
  if (canChoose) {
    const actions = el('div', 'ui-actions');
    const go = uiButton({
      label: node.mission ? t.flow.node.goBriefing : (U.go[node.kind] ?? U.open),
      variant: 'primary',
      onPress: () => {
        sheet.close();
        dispatch({ type: 'ChooseNode', nodeId: node.id });
      },
    });
    go.el.dataset.autofocus = '';
    actions.append(uiButton({ label: U.back, icon: 'back', onPress: () => sheet.close() }).el, go.el);
    body.append(actions);
  }
  const n = nodeInfo(node);
  const sheet = openSheet(n.objective ? `${n.title}: ${n.objective}` : n.title, body);
}
