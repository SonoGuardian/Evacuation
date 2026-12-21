import { MISSIONS, type MissionConfig } from '../data/missions';
import { t } from '../i18n/en';
import type { RunState } from '../sim/run/types';
import { button, el } from './dom';
import { createHelpPanel } from './helpPanel';
import { parseSeed, randomSeed } from './seed';

export interface MenuActions {
  single: (mission: MissionConfig, seed: number) => void;
  /** Start a run with the seed field's text (empty = random). */
  newRun: (seedText: string) => void;
  continueRun: (() => void) | null;
  savedRun: RunState | null;
  /** A saved run could not be loaded and was dropped. */
  discarded: boolean;
}

/** Title screen: seed (random by default, editable), run (new / continue) and single missions. */
export function createMainMenu(initialSeed: number, actions: MenuActions): HTMLElement {
  const root = el('div', 'main-menu');
  const box = el('div', 'menu-box');
  box.append(el('h1', '', t.title), el('p', 'menu-subtitle', t.menu.subtitle));

  const seedRow = el('div', 'seed-row');
  const label = el('label', 'seed-label', t.menu.seed);
  const input = el('input', 'seed-input');
  input.id = 'seed-input';
  label.htmlFor = input.id;
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = String(initialSeed);
  const reroll = button('seed-reroll', t.menu.newSeed, () => {
    input.value = String(randomSeed());
  });
  reroll.title = t.menu.newSeedHint;
  seedRow.append(input, reroll);
  box.append(label, seedRow, el('p', 'seed-hint', t.menu.seedHint));

  if (actions.discarded) box.append(el('p', 'run-warning', t.run.menu.saveDiscarded));
  const saved = actions.savedRun;
  if (actions.continueRun && saved) {
    const cont = button('menu-mission menu-run', '', actions.continueRun);
    cont.append(el('strong', '', t.run.menu.continueRun), el('span', '', t.run.menu.continueHint(saved.position.layer + 1, saved.map.length)));
    box.append(cont);
  }
  const fresh = button('menu-mission menu-run', '', () => actions.newRun(input.value.trim()));
  fresh.append(el('strong', '', t.run.menu.newRun), el('span', '', t.run.menu.newRunHint));
  box.append(fresh);

  box.append(el('h3', '', t.run.menu.singleMission));
  for (const mission of MISSIONS) {
    const info = t.missions[mission.id];
    const b = button('menu-mission', '', () => {
      const seed = parseSeed(input.value) ?? randomSeed();
      actions.single(mission, seed);
    });
    b.append(el('strong', '', info.name), el('span', '', info.description));
    box.append(b);
  }
  const help = createHelpPanel(null);
  box.append(button('menu-controls', t.menu.controls, () => help.classList.toggle('hidden')));
  root.append(box, help);
  return root;
}
