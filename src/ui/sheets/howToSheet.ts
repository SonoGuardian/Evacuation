import { CONTROLS, HELP_TABS, type HelpTab } from '../../data/controls';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { tabs } from '../components/tabs';
import { el } from '../dom';
import { type IconName, icon } from '../theme/icons';

const TAB_ICONS: Record<HelpTab, IconName[]> = {
  basics: ['soldier', 'pause', 'play'],
  combat: ['fireFree', 'fireReturn', 'fireHold', 'target'],
  stealth: ['noise', 'walk', 'sneak'],
  exploring: ['map', 'door', 'search', 'case'],
  formations: ['formationFree', 'formationColumn', 'formationLine', 'formationWedge'],
  run: ['target', 'cache', 'camp', 'flag'],
  shelter: ['shelter', 'weight', 'scrap', 'rations'],
};

/** Touch or mouse? Decided by the primary pointer. */
export function isTouchFirst(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

/** How to play: short text per tab, icon row, and controls for the current input type (toggleable). */
export function openHowTo(initial: HelpTab = 'basics'): void {
  const H = t.help.howTo;
  let touch = isTouchFirst();
  const render = (tab: HelpTab) => () => {
    const box = el('div', 'howto');
    const row = el('div', 'howto__icons');
    for (const n of TAB_ICONS[tab]) row.append(icon(n));
    box.append(row, el('p', '', H.intro[tab]));
    for (const line of H.extra[tab]) box.append(el('p', 'howto__extra', line));
    const list = CONTROLS.filter((c) => c.tab === tab && !(touch && c.id === 'shortcuts'));
    if (list.length) {
      const dl = el('dl', 'howto__controls');
      for (const c of list) {
        const text = t.help.controls[c.id];
        dl.append(el('dt', '', text.action), el('dd', '', touch ? text.touch : text.desktop));
      }
      box.append(dl);
      const toggle = uiButton({
        label: touch ? H.showDesktop : H.showTouch,
        onPress: () => {
          touch = !touch;
          box.replaceWith(render(tab)());
        },
      });
      box.append(toggle.el);
    }
    return box;
  };
  openSheet(H.title, tabs(HELP_TABS.map((id) => ({ id, label: H.tabs[id], render: render(id) })), initial));
}

/** "?" overlay: every keyboard shortcut, from the same controls list. */
export function openShortcuts(): void {
  const dl = el('dl', 'howto__controls');
  for (const c of CONTROLS.filter((x) => x.hotkey)) {
    const text = t.help.controls[c.id];
    dl.append(el('dt', '', text.action), el('dd', 'howto__keys', text.desktop));
  }
  openSheet(t.help.shortcuts.title, dl);
}
