import { DEV_TOOLS } from '../../data/dev';
import { t } from '../../i18n/en';
import type { RunAction, RunState } from '../../sim/run/types';
import { button, el } from '../dom';
import { nodeCard } from './nodeCard';
import { squadPanel } from './squadPanel';

/** Layers as rows (earliest at the top), one node to choose in the current layer. */
export function runMapScreen(run: RunState, dispatch: (a: RunAction) => void, onMenu: () => void): HTMLElement {
  const chosen = new Set(run.log.flatMap((e) => (e.type === 'node' ? [e.nodeId] : [])));
  const main = el('div', 'run-main');
  main.append(el('h2', '', t.run.map.title));
  run.map.forEach((layer, i) => {
    const row = el('div', `run-layer ${i === run.position.layer ? 'current' : i < run.position.layer ? 'past' : 'future'}`);
    row.append(el('span', 'run-layer-label', t.run.map.layer(i + 1)));
    const nodes = el('div', 'run-layer-nodes');
    for (const node of layer) {
      const state = i === run.position.layer ? 'open' : i < run.position.layer ? (chosen.has(node.id) ? 'chosen' : 'past') : 'locked';
      const choose = state === 'open' ? () => dispatch({ type: 'ChooseNode', nodeId: node.id }) : undefined;
      nodes.append(nodeCard(node, state, choose));
    }
    row.append(nodes);
    main.append(row);
  });
  const actions = el('div', 'run-actions');
  let armed = false;
  const abandon = button('run-abandon', t.run.map.abandon, () => {
    if (!armed) {
      armed = true;
      abandon.textContent = t.run.map.abandonConfirm;
      return;
    }
    dispatch({ type: 'Abandon' });
  });
  actions.append(button('run-menu', t.end.menu, onMenu), abandon);
  if (DEV_TOOLS.enabled) {
    actions.append(
      button('run-dev', t.run.dev.addMedkits, () => dispatch({ type: 'DevAddMedkits' })),
      button('run-dev', t.run.dev.addAmmo, () => dispatch({ type: 'DevAddAmmo' })),
      button('run-dev', t.run.dev.skipToFinal, () => dispatch({ type: 'DevSkipToFinal' })),
    );
  }
  main.append(actions);
  return frame(main, squadPanel(run));
}

/** Run screen layout: content + squad panel (side by side when wide, stacked when narrow). */
export function frame(main: HTMLElement, side: HTMLElement): HTMLElement {
  const root = el('div', 'run-screen');
  root.append(main, side);
  return root;
}
