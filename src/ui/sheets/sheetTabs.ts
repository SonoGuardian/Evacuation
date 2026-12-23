import { FIRE_MODE_CYCLE } from '../../data/fireModes';
import { t } from '../../i18n/en';
import type { RunAction } from '../../sim/run/types';
import { bar } from '../components/bar';
import { uiButton } from '../components/button';
import { sectionTitle } from '../components/card';
import { table } from '../components/table';
import { attachTooltip } from '../components/tooltip';
import { el } from '../dom';
import { devSection } from './sheetDev';
import { icon } from '../theme/icons';
import type { GearVM } from '../viewmodels/sheetGearVM';
import { dollCard } from '../gear/dollCard';
import type { RecordVM } from '../viewmodels/sheetRecordVM';
import { type AttributeRowVM, type DerivedRowVM, rankLines } from '../viewmodels/sheetStatsVM';
import type { OverviewVM, SheetEntry } from '../viewmodels/sheetVM';

const S = () => t.soldier.sheet;
type Act = ((a: RunAction) => void) | undefined;

export interface QuickActions {
  select: (id: number) => void;
  center: (id: number) => void;
}

export function overviewTab(vm: OverviewVM, e: SheetEntry, act: Act, quick?: QuickActions): HTMLElement {
  const root = el('div', 'sheet-tab');
  root.append(sectionTitle(S().hp), bar('hp', vm.hp, vm.maxHp));
  root.append(sectionTitle(S().ammo), el('p', 'num', vm.ammo));
  if (vm.reserve) root.append(el('p', 'muted', vm.reserve));
  if (quick && e.live?.alive !== false) {
    const row = el('div', 'sheet-segment');
    row.append(
      uiButton({ label: S().select, icon: 'soldier', onPress: () => quick.select(e.soldier.id) }).el,
      uiButton({ label: S().center, icon: 'target', onPress: () => quick.center(e.soldier.id) }).el,
    );
    root.append(sectionTitle(S().quick), row);
  }
  root.append(sectionTitle(vm.fireModeEditable ? S().fireMode : S().fireModeNow));
  const modes = el('div', 'sheet-segment');
  modes.setAttribute('role', 'radiogroup');
  modes.setAttribute('aria-label', S().fireMode);
  for (const m of FIRE_MODE_CYCLE) {
    const b = uiButton({
      label: `${t.fireMode.glyph[m]} ${t.fireMode[m]}`,
      variant: m === vm.fireMode ? 'primary' : 'secondary',
      disabled: !vm.fireModeEditable || !act,
      onPress: () => act?.({ type: 'SetFireMode', soldierId: e.soldier.id, mode: m }),
    });
    b.el.setAttribute('role', 'radio');
    b.el.setAttribute('aria-checked', String(m === vm.fireMode));
    modes.append(b.el);
  }
  root.append(modes, sectionTitle(S().background), el('p', 'sheet-background', vm.background));
  const dev = vm.fireModeEditable && act ? devSection(e.soldier, act) : null;
  if (dev) root.append(dev);
  return root;
}

export function statsTab(attrs: readonly AttributeRowVM[], derived: readonly DerivedRowVM[], e: SheetEntry): HTMLElement {
  const root = el('div', 'sheet-tab');
  root.append(sectionTitle(S().attributes));
  const list = el('ul', 'sheet-attrs');
  for (const a of attrs) {
    const li = el('li', 'sheet-attr');
    const meter = el('div', 'sheet-attr__bar');
    meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-valuemin', '1');
    meter.setAttribute('aria-valuemax', '10');
    meter.setAttribute('aria-valuenow', String(a.value));
    meter.setAttribute('aria-label', a.name);
    const fill = el('div', 'sheet-attr__fill');
    fill.style.width = `${a.fill * 100}%`;
    meter.append(fill);
    li.append(el('span', 'sheet-attr__line', a.line), meter);
    list.append(li);
  }
  root.append(list, sectionTitle(S().derived));
  const signGlyph = { better: '▲', worse: '▼', same: '·' } as const;
  root.append(
    table<DerivedRowVM>(
      [
        { label: S().cols.stat, cell: (r) => r.label },
        { label: S().cols.base, cell: (r) => r.base, numeric: true },
        { label: S().cols.mods, cell: (r) => (r.mods.length ? r.mods.join(', ') : '-') },
        {
          label: S().cols.final,
          numeric: true,
          cell: (r) => {
            const span = el('span', `sheet-final sheet-final--${r.sign}`, `${r.final} `);
            const g = el('span', 'sheet-sign', signGlyph[r.sign]);
            g.title = r.signText;
            g.setAttribute('aria-label', r.signText);
            span.append(g);
            return span;
          },
        },
      ],
      derived,
      'sheet-derived',
    ),
  );
  const rank = rankLines(e.soldier);
  if (rank.bonuses) root.append(el('p', 'muted', rank.bonuses));
  root.append(el('p', 'sheet-next-rank', rank.next));
  return root;
}

export function gearTab(vm: GearVM, e: SheetEntry, act: Act): HTMLElement {
  const root = el('div', 'sheet-tab');
  if (vm.disabledReason) root.append(el('p', 'run-note', vm.disabledReason));
  root.append(dollCard(e.soldier));
  const slots = el('div', 'sheet-slots');
  for (const s of vm.slots) {
    const card = el('div', `sheet-slot${s.lock ? ' sheet-slot--locked' : ''}`);
    card.append(el('span', 'sheet-slot__label', s.label));
    if (s.lock) card.append(lockLine(s.lock));
    else if (s.item) {
      const name = el('strong', '', s.item.name);
      attachTooltip(name, s.item.desc);
      card.append(name, el('span', 'muted', s.item.desc));
    } else card.append(el('span', 'muted', S().empty));
    if (s.slot === 'weapon') card.append(...vm.weapon.lines.map((l) => el('span', 'sheet-weapon-line', l)), el('span', 'muted', S().locks.weapon));
    if (s.canUnequip && act) card.append(uiButton({ label: S().unequip, onPress: () => act({ type: 'Unequip', soldierId: e.soldier.id, slot: s.slot, index: s.index }) }).el);
    if ((s.canUnequip && act) || s.slot === 'weapon') slots.append(card);
  }
  root.append(slots, sectionTitle(S().armory));
  if (vm.armory.length === 0) root.append(el('p', 'muted', S().armoryEmpty));
  for (const item of vm.armory) {
    const row = el('div', 'sheet-armory-item');
    row.append(el('strong', '', item.count > 1 ? `${item.name} ×${item.count}` : item.name), el('span', 'muted', item.desc));
    for (const o of item.options) {
      const compare = o.deltas.length ? o.deltas.map((d) => d.text).join('\n') : S().compareNone;
      const b = uiButton({
        label: S().equipTo(o.slotLabel),
        disabled: !!o.blocked || !act,
        description: o.blocked ?? compare,
        onPress: () => act?.({ type: 'Equip', soldierId: e.soldier.id, slot: o.slot, index: o.index, itemId: item.id }),
      });
      row.append(b.el);
      if (o.blocked) row.append(lockLine(o.blocked));
      else {
        const list = el('ul', 'sheet-compare');
        for (const d of o.deltas) list.append(el('li', `sheet-final--${d.sign}`, `${d.sign === 'better' ? '▲' : '▼'} ${d.text}`));
        if (o.deltas.length) row.append(list);
      }
    }
    root.append(row);
  }
  return root;
}

export function recordTab(vm: RecordVM): HTMLElement {
  const root = el('div', 'sheet-tab');
  if (vm.fell) root.append(el('p', 'run-warning', vm.fell));
  root.append(sectionTitle(S().record.totals));
  const dl = el('dl', 'run-brief-rows');
  for (const [k, v] of vm.totals) dl.append(el('dt', '', k), el('dd', 'num', v));
  root.append(dl);
  if (vm.xpHistory.length) root.append(sectionTitle(S().record.xpHistory), el('p', 'num muted', vm.xpHistory.join(' · ')));
  root.append(sectionTitle(S().record.timeline));
  const ol = el('ol', 'sheet-timeline');
  for (const line of vm.timeline) {
    const li = el('li', `sheet-event sheet-event--${line.type}`);
    li.append(el('span', 'sheet-event__when', line.mission), el('span', '', line.text));
    ol.append(li);
  }
  root.append(ol);
  return root;
}

function lockLine(text: string): HTMLElement {
  const span = el('span', 'sheet-slot__lock');
  span.append(icon('lock'), document.createTextNode(text));
  return span;
}
