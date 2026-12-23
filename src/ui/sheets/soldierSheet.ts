import type { ItemId } from '../../data/items';
import type { Resources } from '../../data/resources';
import { ammoResource } from '../../data/resources';
import { t } from '../../i18n/en';
import { weaponOf } from '../../sim/run/roster';
import type { RunAction } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { chip } from '../components/card';
import { rankChevrons } from '../components/rank';
import { type SheetHandle, openSheet } from '../components/sheet';
import { tabs } from '../components/tabs';
import { attachTooltip } from '../components/tooltip';
import { el } from '../dom';
import { recall, remember } from '../settings';
import { gearVM } from '../viewmodels/sheetGearVM';
import { recordVM } from '../viewmodels/sheetRecordVM';
import { attributeRows, derivedRows } from '../viewmodels/sheetStatsVM';
import { type SheetEntry, type SheetMode, cycle, headerVM, overviewVM } from '../viewmodels/sheetVM';
import { portrait } from './portrait';
import { type QuickActions, gearTab, overviewTab, recordTab, statsTab } from './sheetTabs';

/** What the sheet shows; read again after every action so it reflects the new state. */
export interface SheetData {
  entries: SheetEntry[];
  armory: ItemId[];
  reserve: Resources | null;
  /** Why gear cannot change right now (mission, memorial, wrong phase), or null. */
  equipBlocked: string | null;
}

export interface SoldierSheetOptions {
  mode: SheetMode;
  data: () => SheetData;
  startId: number;
  /** Run actions (equip, fire mode). Absent = read-only. */
  act?: (a: RunAction) => void;
  /** Offer a Rename (pencil) button for living soldiers (TASK 12d); absent = names are fixed here. */
  rename?: (soldierId: number, done: () => void) => void;
  /** In a running mission: a Pause shortcut in the header. */
  onPause?: () => void;
  /** In a running mission: select the soldier / center the camera on them. */
  quick?: QuickActions;
}

type TabId = 'overview' | 'stats' | 'gear' | 'record';
const SWIPE_PX = 60;

/**
 * Character sheet (TASK 11e): bottom sheet on phones, side panel on desktop. Arrows and swipe cycle
 * soldiers; tabs Overview / Stats / Gear / Record. Only dispatches run actions; never touches the sim.
 */
export function openSoldierSheet(o: SoldierSheetOptions): SheetHandle | null {
  const first = o.data();
  let index = Math.max(0, first.entries.findIndex((e) => e.soldier.id === o.startId));
  if (!first.entries[index]) return null;
  let tab: TabId = recall('sheet.tab', ['overview', 'stats', 'gear', 'record'] as const, 'overview');
  const content = el('div', 'soldier-sheet');
  const handle = openSheet(t.soldier.sheet.title(first.entries[index].soldier.callsign), content);
  handle.el.classList.add('ui-sheet--soldier');

  const render = () => {
    const d = o.data();
    if (d.entries.length === 0) return handle.close();
    index = Math.min(index, d.entries.length - 1);
    const e = d.entries[index];
    handle.el.setAttribute('aria-label', t.soldier.sheet.title(e.soldier.callsign));
    const title = handle.el.querySelector('.ui-sheet__head h2');
    if (title) title.textContent = t.soldier.sheet.title(e.soldier.callsign);
    const act = o.act
      ? (a: RunAction) => {
          o.act?.(a);
          render();
        }
      : undefined;
    const reserveMags = d.reserve ? d.reserve[ammoResource(weaponOf(e.soldier))] : null;
    const def = (id: TabId, label: string, body: () => HTMLElement) => ({
      id,
      label,
      render: () => {
        tab = id;
        remember('sheet.tab', id);
        return body();
      },
    });
    const T = t.soldier.sheet.tabs;
    content.replaceChildren(
      nav(d.entries.length, (step) => {
        index = cycle(index, step, d.entries.length);
        render();
      }, o.onPause),
      header(e, o.mode, o.rename && e.live?.alive !== false ? () => o.rename?.(e.soldier.id, render) : undefined),
      tabs(
        [
          def('overview', T.overview, () => overviewTab(overviewVM(e, o.mode, reserveMags), e, act, o.quick)),
          def('stats', T.stats, () => statsTab(attributeRows(e.soldier), derivedRows(e.soldier), e)),
          def('gear', T.gear, () => gearTab(gearVM(e.soldier, d.armory, d.equipBlocked), e, act)),
          def('record', T.record, () => recordTab(recordVM(e.soldier, e.fallenAt ?? null))),
        ],
        tab,
      ),
    );
  };

  let startX: number | null = null;
  content.addEventListener('pointerdown', (ev) => (startX = ev.clientX));
  content.addEventListener('pointerup', (ev) => {
    if (startX === null) return;
    const dx = ev.clientX - startX;
    startX = null;
    const n = o.data().entries.length;
    if (Math.abs(dx) < SWIPE_PX || n < 2) return;
    index = cycle(index, dx < 0 ? 1 : -1, n);
    render();
  });
  render();
  return handle;
}

function nav(count: number, step: (n: number) => void, onPause?: () => void): HTMLElement {
  const row = el('div', 'sheet-nav');
  const S = t.soldier.sheet;
  const prev = uiButton({ label: S.prev, icon: 'back', variant: 'icon', disabled: count < 2, onPress: () => step(-1) });
  const next = uiButton({ label: S.next, icon: 'chevron', variant: 'icon', disabled: count < 2, onPress: () => step(1) });
  row.append(prev.el, next.el);
  if (onPause) row.append(uiButton({ label: S.pause, icon: 'pause', onPress: onPause }).el);
  return row;
}

function header(e: SheetEntry, mode: SheetMode, rename?: () => void): HTMLElement {
  const vm = headerVM(e);
  const head = el('div', 'sheet-header');
  const id = el('div', 'sheet-identity');
  const names = el('div', 'sheet-names');
  const callsign = el('div', 'sheet-callsign-row');
  callsign.append(el('strong', 'sheet-callsign', vm.callsign));
  if (rename && mode === 'run') callsign.append(uiButton({ label: t.squad.rename.button(vm.callsign), icon: 'pencil', variant: 'icon', onPress: rename }).el);
  names.append(callsign, el('span', 'muted', vm.name), el('span', 'muted', `${vm.role} · ${vm.weapon}`));
  const rank = el('div', 'sheet-rank');
  const xp = el('div', 'xp-bar');
  const fill = el('div', 'xp-bar__fill');
  fill.style.width = `${vm.xpFill * 100}%`;
  xp.append(fill);
  rank.append(rankChevrons(vm.rank), el('span', '', vm.rankName), el('span', 'muted num', vm.xpText), xp);
  names.append(rank);
  id.append(portrait(e.soldier.look, 72, mode === 'memorial' || e.live?.alive === false), names);
  const chips = el('div', 'sheet-chips');
  for (const c of vm.status) chips.append(chip(c.text, undefined, c.tone));
  for (const c of vm.traits) {
    const tr = chip(c.text, undefined, 'default', c.desc);
    tr.tabIndex = 0;
    if (c.desc) attachTooltip(tr, c.desc);
    chips.append(tr);
  }
  head.append(id, chips);
  return head;
}
