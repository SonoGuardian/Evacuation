import { t } from '../../i18n/en';
import type { RunNode } from '../../sim/run/types';
import { el } from '../dom';

/** A node on the run map: kind, risk skulls, objective, zombie band and the visible reward. */
export function nodeCard(node: RunNode, state: 'open' | 'chosen' | 'past' | 'locked', onChoose?: () => void): HTMLElement {
  const card = el(onChoose ? 'button' : 'div', `run-node ${node.kind} ${state}`);
  if (card instanceof HTMLButtonElement) {
    card.type = 'button';
    card.addEventListener('click', () => onChoose?.());
  }
  const head = el('div', 'run-node-head');
  head.append(el('strong', '', t.run.nodeKinds[node.kind]));
  if (node.risk > 0) head.append(el('span', 'skulls', '☠'.repeat(node.risk), ));
  card.append(head);
  if (node.mission) {
    card.append(el('span', 'run-node-line', t.run.objectives[node.mission.objective]));
    card.append(el('span', 'run-node-line muted', `${t.run.map.tier(node.tier)} · ${t.run.map.zombies(...node.mission.zombieBand)}`));
  } else {
    card.append(el('span', 'run-node-line muted', node.kind === 'camp' ? t.run.map.campText : t.run.map.cacheText));
  }
  if (node.reward) card.append(el('span', `chip reward ${node.reward.kind}`, t.run.rewards[node.reward.kind](node.reward.amount)));
  return card;
}
