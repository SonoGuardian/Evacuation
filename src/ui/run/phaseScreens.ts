import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import { currentNode } from '../../sim/run/reducer';
import { cacheOptions } from '../../sim/run/rewards';
import { belowCap, topUpAmmo } from '../../sim/run/roster';
import type { RunAction, RunState } from '../../sim/run/types';
import { button, el } from '../dom';
import { frame } from './runMapScreen';
import { nodeLabel, squadPanel } from './squadPanel';

type Dispatch = (a: RunAction) => void;

/** Mission briefing: objective, tier, hostiles, reward, ammo warnings; Start / Back. */
export function briefingScreen(run: RunState, dispatch: Dispatch): HTMLElement {
  const node = currentNode(run);
  const main = el('div', 'run-main');
  if (!node?.mission) return frame(main, squadPanel(run));
  const m = node.mission;
  main.append(el('h2', '', `${t.run.briefing.title}: ${nodeLabel(run, node.id)}`));
  const rows: [string, string][] = [
    [t.run.briefing.objective, t.run.objectives[m.objective]],
    [t.run.map.risk, `${'☠'.repeat(node.risk)}  ${t.run.map.tier(node.tier)}`],
    [t.run.briefing.hostiles, `${t.run.map.zombies(...m.zombieBand)} ${m.runners > 0 ? t.run.briefing.runners(m.runners) : ''}`],
  ];
  if (node.reward) rows.push([t.run.briefing.reward, t.run.rewards[node.reward.kind](node.reward.amount)]);
  main.append(table(rows));
  if (node.kind === 'final') main.append(el('p', 'run-note', t.run.briefing.finalText));
  else {
    main.append(el('p', 'run-note', t.run.briefing.silentHint(RUN.silentShotsThreshold)));
    if (m.objective === 'retrieve') main.append(el('p', 'run-note', t.run.briefing.retrieveHint));
  }
  // Preview the automatic top-up to warn about soldiers who will start short.
  const short = topUpAmmo(run.roster, run.reserve.mags).roster.filter(belowCap).map((s) => s.callsign);
  if (short.length > 0) main.append(el('p', 'run-warning', t.run.briefing.ammoWarning(short.join(', '))));
  const actions = el('div', 'run-actions');
  actions.append(
    button('run-primary', t.run.briefing.start, () => dispatch({ type: 'StartMission' })),
    button('', t.run.briefing.back, () => dispatch({ type: 'Back' })),
  );
  main.append(actions);
  return frame(main, squadPanel(run));
}

/** After a successful mission: loot, silent bonus, casualties; Continue to the map. */
export function resultScreen(run: RunState, dispatch: Dispatch): HTMLElement {
  const main = el('div', 'run-main');
  main.append(el('h2', '', t.run.result.title));
  const last = run.lastResult;
  if (last) {
    const fallen = run.fallen.filter((f) => last.fallen.includes(f.soldier.id)).map((f) => f.soldier.callsign);
    const loot = last.reward ? t.run.rewards[last.reward.kind](last.reward.amount) : t.run.result.noLoot;
    main.append(
      table([
        [t.run.result.loot, loot],
        [t.end.time, `${Math.floor(last.result.durationSeconds / 60)}:${String(Math.floor(last.result.durationSeconds % 60)).padStart(2, '0')}`],
        [t.end.shots, String(last.result.stats.shots)],
        [t.end.kills, String(last.result.stats.kills)],
        [t.run.result.casualties, fallen.length > 0 ? fallen.join(', ') : t.run.result.none],
      ]),
    );
    if (last.silent) main.append(el('p', 'run-good', t.run.result.silent));
  }
  main.append(button('run-primary', t.run.result.continue, () => dispatch({ type: 'Continue' })));
  return frame(main, squadPanel(run));
}

/** Camp: rest once, spend medkits on soldiers, move on. */
export function campScreen(run: RunState, dispatch: Dispatch): HTMLElement {
  const main = el('div', 'run-main');
  main.append(el('h2', '', t.run.camp.title), el('p', 'run-note', t.run.map.campText));
  const rest = button('run-primary', run.camp?.rested ? t.run.camp.rested : t.run.camp.rest, () => dispatch({ type: 'CampRest' }));
  rest.disabled = !!run.camp?.rested;
  main.append(rest, button('', t.run.camp.continue, () => dispatch({ type: 'Continue' })));
  const healButton = (s: RunState['roster'][number]) => {
    const b = button('run-heal', t.run.camp.heal(run.reserve.medkits), () => dispatch({ type: 'CampHeal', soldierId: s.id }));
    b.disabled = run.reserve.medkits <= 0 || s.hp >= s.maxHp;
    return b;
  };
  return frame(main, squadPanel(run, healButton));
}

/** Cache: pick one bundle. */
export function cacheScreen(run: RunState, dispatch: Dispatch): HTMLElement {
  const node = currentNode(run);
  const main = el('div', 'run-main');
  main.append(el('h2', '', t.run.cache.title), el('p', 'run-note', t.run.map.cacheText));
  const cards = el('div', 'run-layer-nodes');
  for (const o of node ? cacheOptions(run, node.tier) : []) {
    const card = button('run-node cache-option', '', () => dispatch({ type: 'CachePick', option: o.kind }));
    card.append(el('strong', '', t.run.rewardNames[o.kind]), el('span', `chip reward ${o.kind}`, t.run.rewards[o.kind](o.amount)));
    cards.append(card);
  }
  main.append(cards);
  return frame(main, squadPanel(run));
}

export function table(rows: readonly [string, string][]): HTMLElement {
  const dl = el('dl', 'end-stats');
  for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v));
  return dl;
}
