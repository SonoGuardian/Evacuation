import { MODULES, type ModuleId } from '../../data/modules';
import { SHELTER_LAYOUT } from '../../data/shelterLayout';
import { t } from '../../i18n/en';
import type { ShelterFx } from '../../render/shelter/fx';
import { shelterArt } from '../../render/shelter/shelterArt';
import { viewDevRow } from './shelterViewDev';
import type { ShelterSceneDeps } from '../../render/shelter/ShelterScene';
import { shouldAnimate } from '../../render/shelter/ambientMath';
import { DISPLAY_PREFS } from '../../render/displayPrefs';
import { applyBaseAction, type BaseAction } from '../../sim/base/actions';
import type { BaseState } from '../../sim/base/types';
import { uiButton } from '../components/button';
import { chip } from '../components/card';
import { confirmDialog } from '../components/confirmDialog';
import { sheetOpen } from '../components/sheet';
import { toast } from '../components/toast';
import { el } from '../dom';
import { resourceList } from '../resourceText';
import { loadUiSettings } from '../settings';
import { openStorage } from './storageScreen';
import { setPendingPick } from '../gear/prepGear';
import type { ItemId } from '../../data/items';
import type { ResourceId } from '../../data/resources';
import { stockStrip as stockVM } from '../viewmodels/shelterVM';
import { loadBase, saveBase } from './baseStore';
import { actionFx } from './shelterFxPlan';
import type { ShelterHost } from './shelterHub';
import { stockStrip } from './shelterParts';
import { openArmory, openBarracks, openBuild, openModule, openRecords, openWorkshop } from './shelterSheets';
import { type BadgeId, buildShelterView, type ShelterView } from './shelterView';
import { markDraftSeen, markNew, markSeen, SHELTER_DEV, viewCtx } from './shelterViewPrefs';

/**
 * The shelter cross-section screen (TASK 14b): DOM chrome (stock strip, EP, Prepare, secondary
 * buttons, list-view toggle, an accessible list of rooms) over the Phaser ShelterScene. Every action
 * goes through the TASK 13 reducer and the TASK 13 sheets; the scene only draws and reports taps.
 */
export interface ShelterSceneControl {
  start(deps: ShelterSceneDeps): void;
  stop(): void;
}

const V = t.base.view;
const name = (id: string) => t.base.modules[id as ModuleId]?.name ?? id;

export function showShelterView(host: ShelterHost & { scene: ShelterSceneControl }, toList: () => void, devRow?: (base: BaseState, render: () => void) => HTMLElement): { fx: () => ShelterFx | null } {
  let base = loadBase().base;
  let version = 1;
  let view: ShelterView = buildShelterView(base, viewCtx());
  let selected: string | null = null;
  let fx: ShelterFx | null = null;
  let devOpen = false;
  const root = el('div', 'shelter-view');
  const top = el('header', 'shelter-view__top');
  const bottom = el('footer', 'shelter-view__bottom');
  const list = el('ul', 'visually-hidden');
  list.setAttribute('aria-label', V.mapView);
  root.append(top, list, bottom);

  const refresh = () => {
    base = loadBase().base;
    view = buildShelterView(base, viewCtx());
    version++;
    chrome();
  };
  const dispatch = (a: BaseAction): boolean => {
    const before = loadBase().base;
    const after = applyBaseAction(before, a);
    if (after === before) return false;
    saveBase(after);
    for (const e of actionFx(before, after, a)) {
      fx?.play(e);
      if ((e.kind === 'build' || e.kind === 'upgrade') && 'moduleId' in e) markNew(e.moduleId);
      if ('spent' in e) floatSpent(e.spent);
    }
    refresh();
    return true;
  };
  const storage = (focus?: ResourceId) => openStorage({ base: () => loadBase().base, dispatch, pinsChanged: refresh, equip: host.runActive ? undefined : (item) => { setPendingPick(item as ItemId); host.prepare(); } }, focus);

  const floatSpent = (spent: Partial<Record<string, number>>) => {
    const text = resourceList(Object.fromEntries(Object.entries(spent).map(([k, v]) => [k, v])) as never);
    if (!text) return;
    const n = el('span', 'shelter-spend', `−${text}`);
    top.append(n);
    window.setTimeout(() => n.remove(), 900);
  };

  const openCell = (cellId: string) => {
    const cell = view.cells.find((c) => c.cellId === cellId);
    const layoutCell = SHELTER_LAYOUT.cells.find((c) => c.id === cellId);
    if (!cell || !layoutCell) return;
    selected = cellId;
    if (cell.state === 'empty') return openBuild(base, (layoutCell.slotIndex ?? 0) + 1, dispatch);
    if (cell.state === 'locked') {
      selected = null;
      const exp = view.expansion;
      if (!exp || exp.cellId !== cellId) return toast(V.lockedLabel(null));
      if (!exp.canAfford) return toast(t.base.hub.expandHint(exp.epCost, base.expansionPoints));
      return confirmDialog({ title: t.base.hub.lockedSlot(base.slots + 1), message: V.dig(exp.epCost), confirmLabel: t.base.hub.expand(exp.epCost), cancelLabel: t.base.dev.cancel, onConfirm: () => dispatch({ type: 'ExpandSlots' }) });
    }
    if (cell.moduleId) {
      markSeen(cell.moduleId);
      refresh();
      if (cell.moduleId === 'storage') return storage();
      openModule(base, cell.moduleId, dispatch);
    }
  };
  const openBadge = (cellId: string, badge: BadgeId) => {
    const cell = view.cells.find((c) => c.cellId === cellId);
    if (!cell) return;
    selected = cellId;
    if (badge === 'craftAvailable') return openWorkshop(base, dispatch);
    if (badge === 'draftReady') {
      markDraftSeen(base.stats.runsStarted);
      refresh();
      return openBarracks(base);
    }
    openCell(cellId);
  };
  const hatch = () => {
    if (host.runActive) return toast(t.base.hub.runActive);
    host.prepare();
  };

  function chrome(): void {
    const H = t.base.hub;
    const head = el('div', 'shelter-head');
    head.append(el('h1', '', H.title), chip(H.ep(base.expansionPoints), 'ep', base.expansionPoints > 0 ? 'accent' : 'default', H.epHint));
    top.replaceChildren(head, stockStrip(stockVM(base, loadUiSettings().pinnedResources), storage));
    const prepare = uiButton({ label: H.prepare, description: H.prepareHint, icon: 'shelter', variant: 'primary', disabled: host.runActive, onPress: hatch });
    const tools = el('div', 'ui-actions shelter-tools');
    tools.append(
      uiButton({ label: t.inv.storage.open, icon: 'cache', onPress: () => storage() }).el,
      uiButton({ label: H.armory, icon: 'cache', description: H.armoryCount(base.armory.length), onPress: () => openArmory(base) }).el,
      uiButton({ label: H.workshop, icon: 'hammer', onPress: () => openWorkshop(base, dispatch) }).el,
      uiButton({ label: H.records, icon: 'help', onPress: () => openRecords(base) }).el,
      uiButton({ label: V.listView, onPress: toList }).el,
      uiButton({ label: H.back, onPress: host.menu }).el,
    );
    bottom.replaceChildren(prepare.el, tools);
    if (devRow) {
      const dev = el('details', 'shelter-dev');
      dev.open = devOpen;
      dev.addEventListener('toggle', () => (devOpen = dev.open));
      dev.append(el('summary', '', t.dev.open), devRow(base, refresh), viewDevRow(base, refresh, () => fx));
      bottom.append(dev);
    }
    list.replaceChildren(
      ...view.cells.map((c) => {
        const li = el('li');
        const label =
          c.state === 'locked'
            ? V.lockedLabel(view.expansion?.cellId === c.cellId ? view.expansion.epCost : null)
            : c.state === 'empty'
              ? V.emptyLabel((SHELTER_LAYOUT.cells.find((x) => x.id === c.cellId)?.slotIndex ?? 0) + 1)
              : V.cellLabel(name(c.moduleId ?? ''), V.level(c.level ?? 1), c.badges.map((b) => V.badges[b]).join(', '));
        const b = el('button', '', label);
        b.addEventListener('click', () => openCell(c.cellId));
        li.append(b);
        return li;
      }),
    );
  }

  chrome();
  host.root.replaceChildren(root);
  host.scene.start({
    view: () => view,
    version: () => version,
    selected: () => (sheetOpen() ? selected : (selected = null)),
    insets: () => ({ top: top.getBoundingClientRect().height, bottom: bottom.getBoundingClientRect().height }),
    names: name,
    animate: () => shouldAnimate({ shelterAnimations: loadUiSettings().shelterAnimations, reduceMotion: DISPLAY_PREFS.reduceMotion }),
    art: () => shelterArt(SHELTER_DEV.fallbackArt),
    onCell: openCell,
    onHatch: hatch,
    onBadge: openBadge,
    ready: (f) => (fx = f),
  });
  void MODULES;
  return { fx: () => fx };
}
