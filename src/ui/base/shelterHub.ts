import type { ResourceId } from '../../data/resources';
import { loadUiSettings, saveUiSettings } from '../settings';
import { type ShelterSceneControl, showShelterView } from './shelterScreen';
import { replaceKeepingScroll } from './keepScroll';
import { t } from '../../i18n/en';
import { applyBaseAction, type BaseAction } from '../../sim/base/actions';
import type { BaseState } from '../../sim/base/types';
import { uiButton } from '../components/button';
import { card, chip, sectionTitle } from '../components/card';
import { toast } from '../components/toast';
import { el } from '../dom';
import { type SlotCard, slotCards } from '../viewmodels/shelterVM';
import { loadBase, resetBase, saveBase } from './baseStore';
import { DEV_TOOLS } from '../../data/dev';
import { type DevBaseAction, applyDevBaseAction } from '../../sim/base/dev';
import { confirmDialog } from '../components/confirmDialog';
import { costRow, pips } from './shelterParts';
import { openStorage } from './storageScreen';
import { topBar } from '../components/topBar';
import { setPendingPick } from '../gear/prepGear';
import { GEAR_IDS, type ItemId } from '../../data/items';
import { openArmory, openBarracks, openBuild, openModule, openRecords, openWorkshop } from './shelterSheets';

export interface ShelterHost {
  root: HTMLElement;
  menu: () => void;
  prepare: () => void;
  /** An expedition is already under way (Prepare is disabled). */
  runActive: boolean;
  /** Dev preview: show this base and change nothing. */
  preview?: BaseState;
  /** The cross-section scene (TASK 14b); without it the card list is shown. */
  scene?: ShelterSceneControl;
}

/** Apply a shelter action, save, and tell the caller whether anything changed. */
export type ShelterDispatch = (a: BaseAction) => boolean;

/** The shelter hub (TASK 13g): stock, EP, modules and slots, and the way out. */
export function showShelter(host: ShelterHost): void {
  if (host.preview) {
    const base = host.preview;
    host.root.replaceChildren(hubScreen(base, host, (a) => applyBaseAction(base, a) !== base));
    return;
  }
  const settings = loadUiSettings();
  if (host.scene && !settings.shelterListView) {
    const scene = host.scene;
    const { discarded } = loadBase();
    if (discarded) toast(t.base.discarded, 4000);
    showShelterView({ ...host, scene }, () => {
      saveUiSettings({ ...loadUiSettings(), shelterListView: true });
      scene.stop();
      showShelter(host);
    }, DEV_TOOLS.enabled ? devRow : undefined);
    return;
  }
  host.scene?.stop();
  const render = (keep = true) => {
    const { base, discarded } = loadBase();
    if (discarded) toast(t.base.discarded, 4000);
    const screen = hubScreen(base, host, dispatch);
    if (host.scene) {
      const scene = host.scene;
      screen.querySelector('.shelter-box')?.append(
        uiButton({
          label: t.base.view.mapView,
          onPress: () => {
            saveUiSettings({ ...loadUiSettings(), shelterListView: false });
            showShelter({ ...host, scene });
          },
        }).el,
      );
    }
    if (DEV_TOOLS.enabled) screen.querySelector('.shelter-box')?.append(devRow(base, render));
    replaceKeepingScroll(host.root, screen, keep);
  };
  const dispatch: ShelterDispatch = (a) => {
    const before = loadBase().base;
    const after = applyBaseAction(before, a);
    if (after === before) return false;
    saveBase(after);
    render();
    return true;
  };
  render(false);
}

function hubScreen(base: BaseState, host: ShelterHost, dispatch: ShelterDispatch): HTMLElement {
  const H = t.base.hub;
  const root = el('div', 'main-menu shelter');
  const box = el('div', 'menu-box shelter-box');
  const storage = (focus?: ResourceId) => openStorage({ base: () => (host.preview ? base : loadBase().base), dispatch, pinsChanged: () => showShelter(host), equip: host.runActive ? undefined : (item) => { setPendingPick(item as ItemId); host.prepare(); } }, focus);
  box.append(topBar({ title: H.title, base, storage }), el('p', 'menu-subtitle', H.subtitle));
  box.append(sectionTitle(H.modules));
  const grid = el('div', 'shelter-grid');
  for (const c of slotCards(base)) grid.append(slotCard(base, c, dispatch));
  box.append(grid);
  if (host.runActive) box.append(el('p', 'run-warning', H.runActive));
  const prepare = uiButton({ label: H.prepare, description: H.prepareHint, icon: 'shelter', variant: 'primary', disabled: host.runActive, onPress: host.prepare });
  const tools = el('div', 'ui-actions shelter-tools');
  tools.append(
    uiButton({ label: t.inv.storage.open, icon: 'cache', onPress: () => storage() }).el,
    uiButton({ label: H.armory, icon: 'cache', state: H.armoryCount(base.armory.length), onPress: () => openArmory(base) }).el,
    uiButton({ label: H.workshop, icon: 'hammer', onPress: () => openWorkshop(base, dispatch) }).el,
    uiButton({ label: H.barracks, icon: 'soldier', onPress: () => openBarracks(base) }).el,
    uiButton({ label: H.records, icon: 'help', onPress: () => openRecords(base) }).el,
  );
  box.append(prepare.el, tools, uiButton({ label: H.back, onPress: host.menu }).el);
  root.append(box);
  return root;
}

function slotCard(base: BaseState, c: SlotCard, dispatch: ShelterDispatch): HTMLElement {
  const H = t.base.hub;
  if (c.kind === 'empty') {
    const box = card('shelter-slot shelter-slot--empty', 'muted');
    box.append(el('strong', '', H.emptySlot(c.slot)), uiButton({ label: H.build, icon: 'hammer', onPress: () => openBuild(base, c.slot, dispatch) }).el);
    return box;
  }
  if (c.kind === 'locked') {
    const box = card('shelter-slot shelter-slot--locked', 'muted');
    box.append(el('strong', '', H.lockedSlot(c.slot)));
    if (c.ep !== null) {
      box.append(uiButton({ label: H.expand(c.ep), icon: 'ep', disabled: !c.canExpand, description: H.expandHint(c.ep, base.expansionPoints), onPress: () => dispatch({ type: 'ExpandSlots' }) }).el);
    }
    return box;
  }
  const box = card(`shelter-slot${c.core ? ' shelter-slot--core' : ''}`);
  const title = el('div', 'shelter-slot__title');
  title.append(el('strong', '', c.name), pips(c.level, c.maxLevel));
  if (c.core) title.append(chip(H.core));
  box.append(title, el('p', 'shelter-slot__effect', c.effect));
  const actions = el('div', 'shelter-slot__actions');
  if (c.upgrade) {
    actions.append(costRow(c.upgrade.cost), uiButton({ label: H.upgrade, disabled: !c.upgrade.affordable, onPress: () => dispatch({ type: 'Upgrade', moduleId: c.id }) }).el);
  } else actions.append(el('span', 'muted', H.maxed));
  actions.append(uiButton({ label: H.details, onPress: () => openModule(base, c.id, dispatch) }).el);
  box.append(actions);
  return box;
}

let devItem = 0;

/** Dev tools on the hub (TASK 13h, 15g): stock, EP, add an item, full reset. Saved straight away. */
function devRow(base: BaseState, render: () => void): HTMLElement {
  const D = t.base.dev;
  const apply = (a: DevBaseAction) => {
    saveBase(applyDevBaseAction(base, a));
    render();
  };
  const row = el('div', 'run-dev');
  row.append(
    uiButton({ label: D.fillStock, onPress: () => apply({ type: 'DevSetStock', fill: 'full' }) }).el,
    uiButton({ label: D.emptyStock, onPress: () => apply({ type: 'DevSetStock', fill: 'empty' }) }).el,
    uiButton({ label: D.addEp, onPress: () => apply({ type: 'DevAddEp', amount: 1 }) }).el,
    uiButton({
      label: D.addItem,
      state: t.soldier.items[GEAR_IDS[devItem % GEAR_IDS.length]][0],
      onPress: () => apply({ type: 'DevAddItem', item: GEAR_IDS[devItem++ % GEAR_IDS.length] }),
    }).el,
    uiButton({
      label: D.reset,
      onPress: () => confirmDialog({ title: D.resetTitle, message: D.resetMessage, confirmLabel: D.reset, cancelLabel: D.cancel, onConfirm: () => (resetBase(), render()) }),
    }).el,
  );
  return row;
}
