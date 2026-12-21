import { MISSIONS, type MissionConfig } from '../data/missions';
import { t } from '../i18n/en';
import { button, el } from './dom';
import { createHelpPanel } from './helpPanel';
import { parseSeed, randomSeed } from './seed';

/** Title screen: map seed (random by default, editable) and mission choice. */
export function createMainMenu(initialSeed: number, onStart: (mission: MissionConfig, seed: number) => void): HTMLElement {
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

  box.append(el('h3', '', t.menu.chooseMission));
  for (const mission of MISSIONS) {
    const info = t.missions[mission.id];
    const b = button('menu-mission', '', () => {
      const seed = parseSeed(input.value) ?? randomSeed();
      onStart(mission, seed);
    });
    b.append(el('strong', '', info.name), el('span', '', info.description));
    box.append(b);
  }
  const help = createHelpPanel(null);
  box.append(button('menu-controls', t.menu.controls, () => help.classList.toggle('hidden')));
  root.append(box, help);
  return root;
}
