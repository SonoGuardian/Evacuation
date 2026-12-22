import { t } from '../../i18n/en';
import type { SimController } from '../../sim/controller';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { openHowTo, openShortcuts } from './howToSheet';
import { openLegend } from './legendSheet';
import { openSettings } from './settingsSheet';

/** In-mission Help: How to play, shortcuts, Settings, Quit to menu (in a sheet, not over the squad). */
export function openHelpMenu(controller: SimController, onQuit?: () => void): void {
  const body = el('div', 'ui-help-menu');
  const sheet = openSheet(t.hud.help, body);
  const go = (fn: () => void) => () => {
    sheet.close();
    fn();
  };
  body.append(
    uiButton({ label: t.help.menu.howToPlay, icon: 'help', onPress: go(() => openHowTo()) }).el,
    uiButton({ label: t.art.legend.title, icon: 'legend', onPress: go(openLegend) }).el,
    uiButton({ label: t.help.shortcuts.title, icon: 'more', onPress: go(openShortcuts) }).el,
    uiButton({ label: t.help.menu.settings, icon: 'settings', onPress: go(() => openSettings(controller)) }).el,
  );
  if (onQuit) body.append(uiButton({ label: t.menu.quitToMenu, icon: 'back', variant: 'danger', onPress: go(onQuit) }).el);
}
