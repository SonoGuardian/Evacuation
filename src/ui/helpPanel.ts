import { t } from '../i18n/en';
import { button, el } from './dom';

/** Controls reference, toggled by the "Help" button. */
export function createHelpPanel(onQuit?: () => void): HTMLElement {
  const panel = el('div', 'help-panel hidden');
  const section = (title: string, lines: readonly string[]) => {
    panel.append(el('h3', '', title));
    const ul = el('ul');
    for (const line of lines) ul.append(el('li', '', line));
    panel.append(ul);
  };
  section(t.helpText.touchTitle, t.helpText.touch);
  section(t.helpText.desktopTitle, t.helpText.desktop);
  if (onQuit) panel.append(button('help-quit', t.menu.quitToMenu, onQuit));
  panel.append(button('help-close', t.hud.close, () => panel.classList.add('hidden')));
  return panel;
}
