import { DEV_TOOLS } from '../../data/dev';
import { t } from '../../i18n/en';
import { currentNode } from '../../sim/run/reducer';
import type { RunState } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { confirmDialog } from '../components/confirmDialog';
import { el } from '../dom';
import { briefingSheet, type RunDispatch } from './briefingSheet';
import { nodeCard, type NodeState } from './nodeCard';
import { runLayout } from './runLayout';
import { loadUiSettings } from '../settings';
import { Hints } from '../hints';

/**
 * The route: layers top to bottom (left to right on a landscape phone) joined by a line. Passed
 * layers are dimmed with their outcome, the current one is highlighted. Any node opens details in a
 * sheet; only the current layer can be entered. In the briefing phase the chosen node's sheet is open.
 */
export function runMapScreen(run: RunState, prev: RunState | null, dispatch: RunDispatch, onMenu: () => void): HTMLElement {
  const U = t.run.ui;
  const layout = runLayout(run, prev, undefined, dispatch);
  const chosen = new Set(run.log.flatMap((e) => (e.type === 'node' ? [e.nodeId] : [])));
  const outcomes = new Map<string, 'success' | 'failed'>();
  let lastNode = '';
  for (const e of run.log) {
    if (e.type === 'node') lastNode = e.nodeId;
    if (e.type === 'mission') outcomes.set(lastNode, e.outcome);
  }
  layout.main.append(el('h2', 'run-title', t.run.map.title));
  const route = el('ol', 'run-route');
  run.map.forEach((layer, i) => {
    const where = i === run.position.layer ? 'current' : i < run.position.layer ? 'past' : 'future';
    const li = el('li', `run-layer run-layer--${where}`);
    const label = el('span', 'run-layer-label', t.run.map.layer(i + 1));
    if (where === 'current') label.append(el('span', 'run-layer-hint', ` · ${U.current}`));
    li.append(label);
    const nodes = el('div', 'run-layer-nodes');
    for (const node of layer) {
      const state: NodeState = where === 'current' ? 'open' : where === 'past' ? (chosen.has(node.id) ? 'chosen' : 'past') : 'locked';
      const open = state === 'past' ? undefined : () => briefingSheet(run, node, state === 'open', dispatch);
      const card = nodeCard(node, state, open);
      const outcome = outcomes.get(node.id);
      if (outcome === 'failed') card.append(Object.assign(el('span', 'run-node-state run-node-state--bad'), { textContent: t.run.endUi.outcome.failed }));
      nodes.append(card);
    }
    li.append(nodes);
    route.append(li);
  });
  layout.main.append(route);
  const hints = new Hints();
  layout.main.prepend(hints.root);
  if (run.phase === 'map') hints.show('firstRunMap');

  const tools = el('div', 'run-tools');
  tools.append(
    uiButton({ label: t.end.menu, icon: 'back', onPress: onMenu }).el,
    uiButton({
      label: U.abandonConfirm,
      variant: 'danger',
      onPress: () =>
        !loadUiSettings().confirmAbandon
          ? dispatch({ type: 'Abandon' })
          : confirmDialog({
          title: U.abandonTitle,
          message: U.abandonText(run.roster.length),
          confirmLabel: U.abandonConfirm,
          cancelLabel: U.cancel,
          danger: true,
          onConfirm: () => dispatch({ type: 'Abandon' }),
        }),
    }).el,
  );
  if (run.provisioned && run.phase === 'map') {
    const R = t.base.run;
    tools.append(
      uiButton({
        label: R.retreat,
        icon: 'shelter',
        onPress: () => confirmDialog({ title: R.retreatTitle, message: R.retreatMessage, confirmLabel: R.retreatConfirm, cancelLabel: R.retreatCancel, onConfirm: () => dispatch({ type: 'Retreat' }) }),
      }).el,
    );
  }
  if (DEV_TOOLS.enabled) {
    const dev = el('div', 'run-dev');
    dev.append(
      uiButton({ label: t.run.dev.addMedkits, onPress: () => dispatch({ type: 'DevAddMedkits' }) }).el,
      uiButton({ label: t.run.dev.addAmmo, onPress: () => dispatch({ type: 'DevAddAmmo' }) }).el,
      uiButton({ label: t.run.dev.skipToFinal, onPress: () => dispatch({ type: 'DevSkipToFinal' }) }).el,
      uiButton({ label: t.run.dev.winRun, onPress: () => dispatch({ type: 'DevWinRun' }) }).el,
    );
    tools.append(dev);
  }
  layout.main.append(tools);
  layout.footer.remove();

  if (run.phase === 'briefing') {
    const node = currentNode(run);
    if (node) requestAnimationFrame(() => briefingSheet(run, node, true, dispatch, () => dispatch({ type: 'Back' })));
  }
  const current = route.children[run.position.layer] as HTMLElement | undefined;
  requestAnimationFrame(() => current?.scrollIntoView({ block: 'center', inline: 'center' }));
  return layout.root;
}

