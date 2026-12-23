import type { ResourceId } from '../../data/resources';
import type { BaseState } from '../../sim/base/types';
import { t } from '../../i18n/en';
import { stockStrip } from '../base/shelterParts';
import { openSettings } from '../sheets/settingsSheet';
import { loadUiSettings } from '../settings';
import { el } from '../dom';
import { stockStrip as stockVM } from '../viewmodels/shelterVM';
import { uiButton } from './button';
import { chip } from './card';

export interface TopBarOptions {
  title: string;
  base: BaseState;
  /** Tap a resource: Storage focused on it. */
  storage?: (focus?: ResourceId) => void;
}

/**
 * Top bar for every non-mission screen (TASK 15f QoL 1): title, EP chip and Settings in one row, the
 * stock strip under it (tap a resource for Storage). Same markup and position everywhere.
 */
export function topBar(o: TopBarOptions): HTMLElement {
  const H = t.base.hub;
  const bar = el('header', 'app-top');
  const row = el('div', 'app-top__row');
  row.append(el('h1', 'app-top__title', o.title));
  row.append(chip(H.ep(o.base.expansionPoints), 'ep', o.base.expansionPoints > 0 ? 'accent' : 'default', H.epHint));
  const gear = uiButton({ label: t.help.settings.title, icon: 'settings', variant: 'icon', onPress: () => openSettings() });
  row.append(gear.el);
  bar.append(row, stockStrip(stockVM(o.base, loadUiSettings().pinnedResources), o.storage));
  return bar;
}
