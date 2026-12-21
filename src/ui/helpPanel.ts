import { AUTOPAUSE_OPTIONS } from '../data/autopause';
import { t } from '../i18n/en';
import type { SimController } from '../sim/controller';
import { loadAutoPause, saveAutoPause } from './settings';
import { button, el } from './dom';

/** Controls reference and auto-pause settings, toggled by the "Help" button. */
export function createHelpPanel(controller: SimController | null, onQuit?: () => void): HTMLElement {
  const panel = el('div', 'help-panel hidden');
  const section = (title: string, lines: readonly string[]) => {
    panel.append(el('h3', '', title));
    const ul = el('ul');
    for (const line of lines) ul.append(el('li', '', line));
    panel.append(ul);
  };
  section(t.helpText.touchTitle, t.helpText.touch);
  section(t.helpText.desktopTitle, t.helpText.desktop);
  panel.append(autoPauseSettings(controller));
  if (onQuit) panel.append(button('help-quit', t.menu.quitToMenu, onQuit));
  panel.append(button('help-close', t.hud.close, () => panel.classList.add('hidden')));
  return panel;
}

/** One checkbox per event type; changes apply at once and are saved. */
function autoPauseSettings(controller: SimController | null): HTMLElement {
  const box = el('div', 'autopause-settings');
  box.append(el('h3', '', t.autoPause.settingsTitle));
  const settings = controller?.autoPause ?? loadAutoPause();
  for (const type of AUTOPAUSE_OPTIONS) {
    const label = el('label', 'autopause-row');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = settings[type];
    input.addEventListener('change', () => {
      settings[type] = input.checked;
      if (controller) controller.autoPause = settings;
      saveAutoPause(settings);
    });
    label.append(input, el('span', '', t.autoPause.labels[type]));
    box.append(label);
  }
  return box;
}
