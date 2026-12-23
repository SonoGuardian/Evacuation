import type { ItemId } from '../../data/items';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { toast } from '../components/toast';
import { el } from '../dom';
import { loadUiSettings, recall, remember } from '../settings';
import { loadBar } from '../base/provisionGear';
import { type CellVM, entryName, withPick } from '../inventory/cellView';
import { itemDetail } from '../inventory/itemDetail';
import { itemGrid, type GridHandlers } from '../inventory/itemGrid';
import type { InvModel } from '../inventory/model';
import { askAmount } from '../inventory/moveSheet';
import { invSession } from '../inventory/session';
import { invFeedback } from '../inventory/feedback';
import { setSlot } from '../../sim/run/equip';
import { canPlace } from '../inventory/doll';
import { applyMoves, baseCells, clearSoldierMoves, type PackTab, packTabs, soldierPackCells, squadPackCells } from './gearPacks';
import { dollView, soldierEncumbrance, statStrip } from './gearVM';
import { paperDoll } from './paperDoll';
import { presetsPanel, type PresetHooks } from './gearPresets';

export interface GearOptions {
  model: InvModel;
  index: number;
  /** Mission in progress: look only. */
  readOnly?: boolean;
  /** After every accepted change. */
  changed?: (m: InvModel) => void;
  /** When the screen closes. */
  done?: (m: InvModel) => void;
  autoFill?: (m: InvModel) => InvModel;
  sameAsLast?: (m: InvModel) => InvModel | null;
  presets?: PresetHooks;
  /** Open with this armory item picked (Storage "Equip…"). */
  pickItem?: ItemId;
  /** Dev buttons (TASK 15g), e.g. "Set load to 80%". Each returns the new model. */
  dev?: { label: string; run: (m: InvModel) => InvModel }[];
}


/** Gear screen (TASK 15e): soldier switcher, paper doll with stats and load, pack grids, tools. */
export function openGear(o: GearOptions): void {
  let index = Math.max(0, Math.min(o.index, o.model.soldiers().length - 1));
  let tabMemory: PackTab = recall('gear.tab', ['soldier', 'squad', 'base'] as const, 'soldier');
  const committed = o.model.soldiers().map((s) => s);
  const body = el('div', 'gear');
  let lastModel = o.model;
  const session = invSession(o.model, () => {
    const m = session.model();
    if (m !== lastModel) invFeedback('placed');
    else if (session.lastRefusal()) invFeedback('refused');
    lastModel = m;
    o.changed?.(m);
    render();
  });
  const sheet = openSheet(t.inv.gear.title(o.model.soldiers()[index]?.callsign ?? ''), body, () => o.done?.(session.model()));
  sheet.el.classList.add('ui-sheet--wide');
  if (o.pickItem) {
    const m = session.model();
    if (m.baseItems()?.includes(o.pickItem)) session.tap({ key: 'start', loc: { kind: 'base' }, entry: { kind: 'item', id: o.pickItem }, icon: null, count: null, tier: null, label: '', state: 'filled' });
  }

  const handlers = (lookup: Map<string, CellVM>): GridHandlers => ({
    tap: (c) => (o.readOnly ? details(c) : session.tap(c)),
    double: (c) => (o.readOnly ? undefined : void (session.quick(c, index) || toast(session.lastRefusal() ?? t.inv.reasons.nothing))),
    details: (c) => details(c),
    drop: (key, to) => {
      const from = lookup.get(key);
      if (from && !o.readOnly && !session.drop(from, to)) toast(session.lastRefusal() ?? t.inv.reasons.nothing);
    },
    cancel: () => session.cancel(),
    lookup: (k) => lookup.get(k),
  });

  function details(c: CellVM): void {
    if (!c.entry) return;
    const s = session.model().soldiers()[index];
    const entry = c.entry;
    let compare;
    if (entry.kind === 'item' && s && c.loc.kind !== 'slot') {
      const spot = ['body', 'utilityA', 'utilityB', 'weaponModA', 'weaponModB', 'feet'].map((d) => canPlace(s, d as never, entry.id)).find((r) => r.ok);
      if (spot && spot.ok) compare = { before: s, after: setSlot(s, spot.slot, spot.index, entry.id) };
    }
    const count = c.count ?? 1;
    const actions = o.readOnly || count < 2 ? [] : [{ label: t.inv.detail.move, run: () => { panel.close(); askAmount(entryName(entry, count), count, (n) => session.tap(c, () => n)); } }];
    const panel = openSheet(entryName(entry, count), itemDetail({ entry, count, compare, actions }));
  }

  function switcher(): HTMLElement {
    const row = el('div', 'gear__switch');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t.inv.gear.switcher);
    const n = session.model().soldiers().length;
    row.append(uiButton({ label: t.soldier.sheet.prev, icon: 'back', variant: 'icon', disabled: n < 2, onPress: () => go(index - 1) }).el);
    session.model().soldiers().forEach((s, i) => {
      const b = uiButton({ label: s.callsign, state: t.roles[s.role].letter, variant: 'secondary', pressed: i === index, onPress: () => go(i) });
      b.el.setAttribute('aria-label', t.inv.gear.pick(s.callsign));
      row.append(b.el);
    });
    row.append(uiButton({ label: t.soldier.sheet.next, icon: 'chevron', variant: 'icon', disabled: n < 2, onPress: () => go(index + 1) }).el);
    return row;
  }

  function go(i: number): void {
    const n = session.model().soldiers().length;
    index = (i + n) % n;
    sheet.el.querySelector('.ui-sheet__head h2')!.textContent = t.inv.gear.title(session.model().soldiers()[index].callsign);
    render();
  }

  function render(): void {
    const scroll = sheet.body.scrollTop;
    const m = session.model();
    const s = m.soldiers()[index];
    if (!s) return;
    const tr = session.pick();
    const lookup = new Map<string, CellVM>();
    const h = handlers(lookup);
    const slots = dollView(m, index, tr);
    const doll = paperDoll(s, slots, Math.min(380, window.innerWidth - 48), h);
    doll.cells.forEach((c) => lookup.set(c.key, c));
    let x0 = 0;
    doll.el.addEventListener('pointerdown', (e) => (x0 = e.clientX));
    doll.el.addEventListener('pointerup', (e) => {
      if (tr.mode === 'idle' && Math.abs(e.clientX - x0) > 70) go(index + (e.clientX < x0 ? 1 : -1));
    });
    const stats = el('dl', 'gear__stats');
    stats.setAttribute('aria-label', t.inv.gear.statsLabel);
    for (const st of statStrip(s, committed.find((c) => c.id === s.id) ?? s)) {
      const d = el('div', `gear__stat gear__stat--${st.sign}`);
      d.append(el('dt', '', t.inv.gear.stats[st.key]), el('dd', 'num', st.value));
      if (st.delta) d.append(el('span', 'gear__delta', `${st.sign === 'better' ? '▲' : '▼'} ${st.delta} ${st.sign === 'better' ? t.inv.gear.better : t.inv.gear.worse}`));
      stats.append(d);
    }
    const enc = soldierEncumbrance(m, index);
    const dollCol = el('div', 'gear__dollcol');
    dollCol.append(doll.el, stats, loadBar(enc.kg, enc.cap, enc.level, `${t.inv.gear.encumbrance}: ${enc.label}`));

    const tabsList = packTabs(m);
    if (!tabsList.includes(tabMemory)) tabMemory = 'soldier';
    const tabRow = el('div', 'gear__tabs');
    tabRow.setAttribute('role', 'group');
    for (const tb of tabsList) tabRow.append(uiButton({ label: t.inv.gear.tabs[tb], variant: 'secondary', pressed: tb === tabMemory, onPress: () => { tabMemory = tb; remember('gear.tab', tb); render(); } }).el);
    const cells = withPick(tabMemory === 'soldier' ? soldierPackCells(m, index) : tabMemory === 'squad' ? squadPackCells(m) : baseCells(m), tr, m);
    cells.forEach((c) => lookup.set(c.key, c));
    const packs = el('div', 'gear__packs');
    packs.append(tabRow, itemGrid(t.inv.gear.tabs[tabMemory], cells, 6, h));
    if (tabMemory === 'soldier' && m.spare(index) === 0) packs.append(el('p', 'muted', t.inv.gear.soldierPackEmpty));
    const refusal = el('p', 'inv-refusal', session.lastRefusal() ?? '');
    refusal.setAttribute('role', 'status');
    packs.append(refusal);
    if (tr.mode === 'picked') {
      const bar = el('div', 'inv-pickbar', t.inv.pickHint);
      bar.append(uiButton({ label: t.inv.cancelPick, variant: 'secondary', onPress: () => session.cancel() }).el);
      packs.append(bar);
    }

    const main = el('div', 'gear__main');
    main.append(dollCol, packs);
    const parts: HTMLElement[] = [switcher(), main];
    if (o.readOnly) parts.push(el('p', 'muted', t.inv.gear.readOnly));
    else parts.push(tools(m), ...(o.presets ? [presetsPanel(o.presets, m, (next) => session.replace(next))] : []));
    if (o.dev?.length && !o.readOnly && loadUiSettings().devTools) {
      const dev = el('details', 'shelter-dev');
      dev.append(el('summary', '', t.dev.open));
      const row = el('div', 'run-dev');
      for (const d of o.dev) row.append(uiButton({ label: d.label, onPress: () => session.replace(d.run(session.model())) }).el);
      dev.append(row);
      parts.push(dev);
    }
    parts.push(uiButton({ label: t.inv.gear.done, variant: 'primary', onPress: () => sheet.close() }).el);
    body.replaceChildren(...parts);
    sheet.body.scrollTop = scroll;
  }

  function tools(m: InvModel): HTMLElement {
    const row = el('div', 'ui-actions gear__tools');
    if (o.autoFill) row.append(uiButton({ label: t.inv.gear.autoFill, variant: 'secondary', onPress: () => session.replace(o.autoFill!(session.model())) }).el);
    if (o.sameAsLast) row.append(uiButton({ label: t.inv.gear.sameAsLast, variant: 'secondary', onPress: () => { const next = o.sameAsLast!(session.model()); if (next) session.replace(next); else toast(t.inv.gear.noLast); } }).el);
    row.append(uiButton({ label: t.inv.gear.clearSoldier, variant: 'secondary', onPress: () => session.replace(applyMoves(m, clearSoldierMoves(m, index))) }).el);
    const undo = uiButton({ label: t.inv.history.undo, icon: 'back', variant: 'secondary', disabled: !session.canUndo(), onPress: () => session.undo() });
    const redo = uiButton({ label: t.inv.history.redo, variant: 'secondary', disabled: !session.canRedo(), onPress: () => session.redo() });
    row.append(undo.el, redo.el);
    return row;
  }

  render();
}
