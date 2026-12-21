import { MISSIONS, type MissionConfig } from '../data/missions';
import { t } from '../i18n/en';
import { button, el } from './dom';
import { createHelpPanel } from './helpPanel';

/** Title screen: pick a mission. */
export function createMainMenu(onStart: (mission: MissionConfig) => void): HTMLElement {
  const root = el('div', 'main-menu');
  const box = el('div', 'menu-box');
  box.append(el('h1', '', t.title), el('p', 'menu-subtitle', t.menu.subtitle), el('h3', '', t.menu.chooseMission));
  for (const mission of MISSIONS) {
    const info = t.missions[mission.id];
    const b = button('menu-mission', '', () => onStart(mission));
    b.append(el('strong', '', info.name), el('span', '', info.description));
    box.append(b);
  }
  const help = createHelpPanel();
  box.append(button('menu-controls', t.menu.controls, () => help.classList.toggle('hidden')));
  root.append(box, help);
  return root;
}
