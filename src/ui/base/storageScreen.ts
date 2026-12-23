import type { ResourceId } from '../../data/resources';
import type { BaseState } from '../../sim/base/types';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { chip } from '../components/card';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { type CellVM, entryName } from '../inventory/cellView';
import { itemDetail } from '../inventory/itemDetail';
import { itemGrid } from '../inventory/itemGrid';
import { kgText } from '../inventory/model';
import { GRID } from '../../data/itemDisplay';
import { loadUiSettings, recall, remember, saveUiSettings } from '../settings';
import { togglePin } from '../viewmodels/shelterVM';
import { STORAGE_FILTERS, STORAGE_SORTS, type StorageFilter, type StorageSort, buildStorageView, craftsFor, neededFor } from '../viewmodels/storageVM';
import type { ShelterDispatch } from './shelterHub';
import { openModule, openWorkshop, recipeName } from './shelterSheets';

export interface StorageHooks {
  base(): BaseState;
  dispatch: ShelterDispatch;
  /** Gear screen with this item picked (TASK 15e); hidden when absent. */
  equip?: (item: string) => void;
  /** Pins changed: the shelter strip redraws. */
  pinsChanged?: () => void;
}

const WIDE = '(min-width: 760px)';

/** Storage (TASK 15d): capacity grid per resource section plus gear, filters, sort, details, pins. */
export function openStorage(h: StorageHooks, focus?: ResourceId): void {
  let filter: StorageFilter = recall('storage.filter', STORAGE_FILTERS, 'all');
  let sort: StorageSort = recall('storage.sort', STORAGE_SORTS, 'category');
  const body = el('div', 'storage');
  const sheet = openSheet(t.inv.storage.title, body);
  sheet.el.classList.add('ui-sheet--wide');
  const side = el('aside', 'storage__detail');
  const main = el('div', 'storage__main');
  body.append(main, side);
  let selected: string | null = null;
  const wrapped: ShelterDispatch = (a) => {
    const ok = h.dispatch(a);
    if (ok) render();
    return ok;
  };

  const showDetail = (c: CellVM) => {
    if (!c.entry) return;
    selected = c.key;
    const base = h.base();
    const S = t.inv.storage;
    const isRes = c.entry.kind === 'res';
    const id = c.entry.id;
    const count = isRes ? Math.max(0, Math.floor(base.stock[id as ResourceId] ?? 0)) : 1;
    const actions = [];
    const crafts = craftsFor(base, isRes ? { res: id as ResourceId } : { item: id as never });
    if (crafts.length) actions.push({ label: t.inv.detail.craft, run: () => openWorkshop(base, wrapped) });
    if (!isRes && h.equip) actions.push({ label: t.inv.detail.equipTo, run: () => { sheet.close(); h.equip?.(id); } });
    if (isRes) {
      const pinned = loadUiSettings().pinnedResources.includes(id);
      actions.push({
        label: pinned ? S.unpin : S.pin,
        run: () => {
          const s = loadUiSettings();
          saveUiSettings({ ...s, pinnedResources: togglePin(s.pinnedResources, id) });
          h.pinsChanged?.();
          render();
          showDetail(c);
        },
      });
    }
    const panel = itemDetail({ entry: c.entry, count, neededFor: isRes ? neededFor(base, id as ResourceId, recipeName) : undefined, actions });
    if (matchMedia(WIDE).matches) side.replaceChildren(panel);
    else openSheet(entryName(c.entry, count), panel, () => (selected = null));
    for (const x of main.querySelectorAll<HTMLElement>('.inv-cell')) x.classList.toggle('inv-cell--selected', x.dataset.key === selected);
  };

  function render(): void {
    const base = h.base();
    const S = t.inv.storage;
    const v = buildStorageView(base, filter, sort);
    const head = el('div', 'storage__head');
    head.append(el('p', 'muted', S.total(kgText(v.totalKg))));
    const storageMod = base.modules.find((m) => m.id === 'storage');
    if (storageMod) head.append(uiButton({ label: `${t.base.modules.storage.name} L${storageMod.level}`, icon: 'cache', variant: 'secondary', onPress: () => openModule(base, 'storage', wrapped) }).el);
    const filters = el('div', 'storage__filters');
    filters.setAttribute('role', 'group');
    for (const f of STORAGE_FILTERS) {
      const b = uiButton({ label: S.filters[f], variant: 'secondary', pressed: f === filter, onPress: () => { filter = f; remember('storage.filter', f); render(); } });
      filters.append(b.el);
    }
    const sortBtn = uiButton({ label: S.sortLabel, state: S.sorts[sort], variant: 'secondary', onPress: () => { sort = STORAGE_SORTS[(STORAGE_SORTS.indexOf(sort) + 1) % STORAGE_SORTS.length]; remember('storage.sort', sort); render(); } });
    filters.append(sortBtn.el);
    const cols = matchMedia(WIDE).matches ? GRID.columnsWide : GRID.columnsPhone;
    const lookup = new Map<string, CellVM>();
    const grids: HTMLElement[] = [];
    if (v.empty) grids.push(el('p', 'muted', S.empty));
    for (const sec of v.sections) {
      const wrap = el('section', 'storage__sec');
      const title = el('h3', 'storage__sec-title', sec.title);
      if (sec.nearCap) title.append(chip(S.nearCap, 'warning', 'warning'));
      wrap.append(title);
      const handlers = { tap: showDetail, double: showDetail, details: showDetail, drop: () => undefined, cancel: () => undefined, lookup: (k: string) => lookup.get(k) };
      for (const r of sec.rows) {
        r.cells.forEach((c) => lookup.set(c.key, c));
        const open = (c: CellVM) => showDetail(c.entry ? c : { ...c, entry: { kind: 'res', id: r.id } });
        const rowHandlers = { ...handlers, tap: open, double: open, details: open };
        const pinned = loadUiSettings().pinnedResources.includes(r.id);
        const extra = el('span', 'storage__amount', `${S.of(r.amount, r.cap)} · ${kgText(r.kg)} kg${pinned ? ` · ${S.pinned}` : ''}`);
        if (r.nearCap) extra.append(chip(S.nearCap, 'warning', 'warning'));
        wrap.append(itemGrid(t.resources[r.id].short, r.cells, cols, rowHandlers, extra));
      }
      if (sec.gear) {
        sec.gear.forEach((c) => lookup.set(c.key, c));
        if (!base.armory.length) wrap.append(el('p', 'muted', S.gearEmpty));
        wrap.append(itemGrid(sec.title, sec.gear, cols, handlers));
      }
      grids.push(wrap);
    }
    main.replaceChildren(head, filters, ...grids);
    if (focus) {
      const first = main.querySelector<HTMLElement>(`.inv-cell[data-key^="base#${focus}#"]`);
      first?.scrollIntoView({ block: 'center' });
      const c = lookup.get(first?.dataset.key ?? '');
      focus = undefined;
      if (c) showDetail(c);
    }
  }
  render();
}
