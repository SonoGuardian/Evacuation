import { t } from '../../i18n/en';
import type { RunNode } from '../../sim/run/types';
import { chip, riskRow } from '../components/card';
import { el } from '../dom';
import { icon } from '../theme/icons';
import { NODE_ICONS } from '../viewmodels/runVM';
import { nodeInfo } from '../viewmodels/nodeVM';
import { REWARD_ICONS, rewardText } from './rewardText';

export type NodeState = 'open' | 'chosen' | 'past' | 'locked';


/** A node on the run map: icon + kind, risk skulls, objective, area size, reward. Tap opens details. */
export function nodeCard(node: RunNode, state: NodeState, onOpen?: () => void): HTMLElement {
  const card = el(onOpen ? 'button' : 'div', `run-node run-node--${node.kind} run-node--${state}`);
  if (card instanceof HTMLButtonElement) {
    card.type = 'button';
    card.addEventListener('click', () => onOpen?.());
  }
  const head = el('div', 'run-node-head');
  const name = el('strong', 'run-node-name');
  name.append(icon(NODE_ICONS[node.kind]), document.createTextNode(t.run.nodeKinds[node.kind]));
  head.append(name);
  if (node.risk > 0) head.append(riskRow(node.risk, t.run.ui.riskLabel(node.risk)));
  card.append(head);
  if (node.mission) {
    // TASK 15b: what matters for the choice: objective, size and length, hostiles, loot band.
    const n = nodeInfo(node, state === 'open');
    const obj = el('span', 'run-node-line');
    if (n.objectiveIcon) obj.append(icon(n.objectiveIcon));
    obj.append(document.createTextNode(n.objective ?? ''));
    card.append(obj);
    card.append(el('span', 'run-node-line muted', [n.area, n.lengthText, n.hostiles].filter(Boolean).join(' · ')));
    if (n.loot) card.append(el('span', 'run-node-line muted', `${t.flow.node.loot}: ${n.loot}`));
  } else {
    card.append(el('span', 'run-node-line muted', node.kind === 'camp' ? t.run.map.campText : t.run.map.cacheText));
  }
  if (node.reward) card.append(chip(rewardText(node.reward), REWARD_ICONS[node.reward.kind], 'accent'));
  if (state === 'chosen') {
    const mark = el('span', 'run-node-state');
    mark.append(icon('check'), document.createTextNode(t.run.ui.chosen));
    card.append(mark);
  }
  return card;
}
