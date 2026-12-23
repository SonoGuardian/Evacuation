import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import { currentNode } from '../../sim/run/reducer';
import { cacheOptions } from '../../sim/run/rewards';
import type { RunState, SoldierState } from '../../sim/run/types';
import { bar } from '../components/bar';
import { uiButton } from '../components/button';
import { el } from '../dom';
import { formatTime } from '../format/time';
import { icon } from '../theme/icons';
import { healPreview } from '../viewmodels/runVM';
import type { RunDispatch } from './briefingSheet';
import { runLayout } from './runLayout';
import { REWARD_ICONS, rewardContents, rewardName, rewardText } from './rewardText';


/** Short result screen: only shown when a saved run is resumed right after a mission. */
export function resultScreen(run: RunState, prev: RunState | null, dispatch: RunDispatch): HTMLElement {
  const layout = runLayout(run, prev, undefined, dispatch);
  layout.main.append(el('h2', 'run-title', t.run.result.title));
  const last = run.lastResult;
  if (last) {
    const fallen = run.fallen.filter((f) => last.fallen.includes(f.soldier.id)).map((f) => f.soldier.callsign);
    layout.main.append(
      table([
        [t.run.result.loot, last.reward ? rewardText(last.reward) : t.run.result.noLoot],
        [t.end.time, formatTime(last.result.durationSeconds)],
        [t.end.shots, String(last.result.stats.shots)],
        [t.end.kills, String(last.result.stats.kills)],
        [t.run.result.casualties, fallen.length > 0 ? fallen.join(', ') : t.run.result.none],
      ]),
    );
    if (last.silent) layout.main.append(el('p', 'run-good', t.run.result.silent));
  }
  layout.footer.append(uiButton({ label: t.run.result.continue, variant: 'primary', onPress: () => dispatch({ type: 'Continue' }) }).el);
  return layout.root;
}

/** Camp: rest once (with the HP preview), spend medkits per soldier (before -> after), move on. */
export function campScreen(run: RunState, prev: RunState | null, dispatch: RunDispatch): HTMLElement {
  const C = t.run.ui.camp;
  const noMedkits = run.pack.resources.medkit <= 0;
  const heal = (s: SoldierState) => {
    const full = s.hp >= s.maxHp;
    const b = uiButton({
      label: full ? C.full : C.healPreview(s.hp, healPreview(s)),
      icon: 'medkit',
      disabled: full || noMedkits,
      onPress: () => dispatch({ type: 'CampHeal', soldierId: s.id }),
      className: 'run-heal',
    });
    return b.el;
  };
  const layout = runLayout(run, prev, undefined, dispatch);
  layout.main.append(el('h2', 'run-title', t.run.camp.title), el('p', 'run-note', t.run.map.campText));
  const rest = el('div', 'run-card');
  const rested = !!run.camp?.rested;
  rest.append(
    uiButton({ label: rested ? t.run.camp.rested : t.run.camp.rest, icon: rested ? 'check' : 'camp', disabled: rested, onPress: () => dispatch({ type: 'CampRest' }) }).el,
    el('p', 'run-note', C.restPreview(Math.round(RUN.campRestHealPct * 100))),
  );
  const kits = el('p', noMedkits ? 'run-warning' : 'run-note', noMedkits ? C.noMedkits : C.medkitsLeft(run.pack.resources.medkit));
  layout.main.append(rest, kits);
  if (run.camp?.item) layout.main.append(el('p', 'run-note', t.run.camp.gear(t.soldier.items[run.camp.item][0])));
  const list = el('div', 'run-camp-list');
  for (const s of run.roster) {
    const row = el('div', 'run-camp-row');
    const who = el('div', 'run-camp-who');
    who.append(el('strong', '', s.callsign), el('span', 'muted', t.roles[s.role].name), bar('hp', s.hp, s.maxHp));
    row.append(who, heal(s));
    list.append(row);
  }
  layout.main.append(list);
  layout.footer.append(uiButton({ label: t.run.camp.continue, variant: 'primary', onPress: () => dispatch({ type: 'Continue' }) }).el);
  return layout.root;
}

/** Cache: pick one bundle; the survivor bundle is missing (and explained) when the squad is full. */
export function cacheScreen(run: RunState, prev: RunState | null, dispatch: RunDispatch): HTMLElement {
  const layout = runLayout(run, prev, undefined, dispatch);
  const node = currentNode(run);
  layout.main.append(el('h2', 'run-title', t.run.cache.title), el('p', 'run-note', t.run.map.cacheText));
  const cards = el('div', 'run-cache');
  const options = node ? cacheOptions(run, node.tier) : [];
  for (const o of options) {
    const card = el('button', 'run-node run-node--open cache-option');
    card.type = 'button';
    const name = el('strong', 'run-node-name');
    name.append(icon(REWARD_ICONS[o.kind]), document.createTextNode(rewardName(o)));
    card.append(name, el('span', 'run-node-line', rewardContents(o)), el('span', 'ui-chip ui-chip--accent', rewardText(o)));
    card.addEventListener('click', () => dispatch({ type: 'CachePick', option: o.kind }));
    cards.append(card);
  }
  layout.main.append(cards);
  if (!options.some((o) => o.kind === 'survivor')) layout.main.append(el('p', 'run-note', t.run.ui.cache.rosterFull(RUN.maxRoster)));
  layout.footer.remove();
  return layout.root;
}

export function table(rows: readonly [string, string][]): HTMLElement {
  const dl = el('dl', 'run-brief-rows');
  for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', 'num', v));
  return dl;
}
