import { MISSIONS, type MissionConfig } from '../data/missions';
import { t } from '../i18n/en';
import type { RunState } from '../sim/run/types';
import { uiButton } from './components/button';
import { disclosure, sectionTitle } from './components/card';
import { el } from './dom';
import { loadArchive } from './run/runStore';
import { openHowTo } from './sheets/howToSheet';
import { openSettings } from './sheets/settingsSheet';
import { parseSeed, randomSeed } from './seed';
import { runHistory } from './viewmodels/runVM';

export interface MenuActions {
  single: (mission: MissionConfig, seed: number) => void;
  /** Start a run with the seed field's text (empty = random). */
  newRun: (seedText: string) => void;
  continueRun: (() => void) | null;
  savedRun: RunState | null;
  /** A saved run could not be loaded and was dropped. */
  discarded: boolean;
}

function storageWorks(): boolean {
  try {
    localStorage.setItem('evacuation.probe', '1');
    localStorage.removeItem('evacuation.probe');
    return true;
  } catch {
    return false;
  }
}

/**
 * Title screen: Continue run (with where it stands), New run, Single mission, Settings, How to play,
 * recent runs. The map seed sits under an "Advanced" disclosure; it applies to New run and Single mission.
 */
export function createMainMenu(initialSeed: number, actions: MenuActions): HTMLElement {
  const M = t.help.menu;
  const root = el('div', 'main-menu');
  const box = el('div', 'menu-box');
  box.append(el('h1', '', t.title), el('p', 'menu-subtitle', t.menu.subtitle));
  if (!storageWorks()) box.append(el('p', 'run-warning', M.noSave));
  if (actions.discarded) box.append(el('p', 'run-warning', t.run.menu.saveDiscarded));

  const input = el('input', 'seed-input');
  input.id = 'seed-input';
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = String(initialSeed);

  const big = (title: string, hint: string, onPress: () => void, primary: boolean) => {
    const b = el('button', `menu-entry${primary ? ' menu-entry--primary' : ''}`);
    b.type = 'button';
    b.append(el('strong', '', title), el('span', '', hint));
    b.addEventListener('click', onPress);
    return b;
  };
  const saved = actions.savedRun;
  if (actions.continueRun && saved) {
    box.append(big(t.run.menu.continueRun, M.continueHint(saved.position.layer + 1, saved.map.length, saved.roster.length, saved.pack.resources.medkit), actions.continueRun, true));
  }
  box.append(big(t.run.menu.newRun, t.run.menu.newRunHint, () => actions.newRun(input.value.trim()), !saved));

  box.append(sectionTitle(t.run.menu.singleMission));
  const list = el('div', 'menu-missions');
  for (const mission of MISSIONS) {
    const info = t.missions[mission.id];
    list.append(big(info.name, info.description, () => actions.single(mission, parseSeed(input.value) ?? randomSeed()), false));
  }
  box.append(list);

  const seedBox = el('div', 'menu-seed');
  const label = el('label', 'seed-label', t.menu.seed);
  label.htmlFor = input.id;
  const row = el('div', 'seed-row');
  row.append(input, uiButton({ label: t.menu.newSeed, description: t.menu.newSeedHint, onPress: () => (input.value = String(randomSeed())) }).el);
  seedBox.append(label, row, el('p', 'seed-hint', t.menu.seedHint));
  box.append(disclosure(M.advanced, seedBox));

  const tools = el('div', 'ui-actions menu-tools');
  tools.append(uiButton({ label: M.settings, icon: 'settings', onPress: () => openSettings() }).el, uiButton({ label: M.howToPlay, icon: 'help', onPress: () => openHowTo() }).el);
  box.append(tools);

  const history = runHistory(loadArchive());
  const histList = el('ol', 'menu-history');
  if (history.length === 0) histList.append(el('li', 'muted', t.run.history.empty));
  for (const h of history) {
    const li = el('li');
    li.append(el('strong', '', h.line), el('span', 'muted num', [h.date, h.seed && `seed ${h.seed}`].filter(Boolean).join(' · ')));
    histList.append(li);
  }
  box.append(disclosure(t.run.history.title, histList));
  root.append(box);
  return root;
}
