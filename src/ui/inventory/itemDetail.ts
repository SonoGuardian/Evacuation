import { ITEM_DISPLAY, RESOURCE_DISPLAY } from '../../data/itemDisplay';
import { itemKg } from '../../data/load';
import { getResource } from '../../data/resources';
import type { SoldierState } from '../../sim/run/types';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { icon, type IconName } from '../theme/icons';
import { statDeltas } from '../viewmodels/sheetStatsVM';
import { entryName } from './cellView';
import { type Entry, kgText } from './model';

export interface DetailAction {
  label: string;
  run(): void;
  disabled?: string;
}

export interface DetailOptions {
  entry: Entry;
  count: number;
  /** Gear compare: the soldier as is and with the item. */
  compare?: { before: SoldierState; after: SoldierState };
  neededFor?: string[];
  actions?: DetailAction[];
}

/** Item details (TASK 15c): name, category, tier, weight, effects vs equipped, uses, actions. */
export function itemDetail(o: DetailOptions): HTMLElement {
  const el = document.createElement('div');
  el.className = 'inv-detail';
  const d = o.entry.kind === 'res' ? RESOURCE_DISPLAY[o.entry.id] : ITEM_DISPLAY[o.entry.id];
  const unit = o.entry.kind === 'res' ? getResource(o.entry.id).weightKg : itemKg(o.entry.id);
  const head = document.createElement('div');
  head.className = 'inv-detail__head';
  head.append(icon(d.icon as IconName, 'icon inv-detail__icon'));
  const name = document.createElement('strong');
  name.textContent = entryName(o.entry, o.count) + (o.count > 1 ? ` ×${o.count}` : '');
  head.append(name);
  el.append(head);
  const facts = document.createElement('dl');
  facts.className = 'inv-detail__facts';
  const add = (k: string, v: string) => {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    facts.append(dt, dd);
  };
  add(t.inv.detail.category, t.inv.categories[d.category] ?? d.category);
  add(t.inv.detail.tier, `${'•'.repeat(d.tier)} ${d.tier}`);
  add(t.inv.detail.weightLabel, o.count > 1 ? t.inv.detail.weight(kgText(unit), kgText(unit * o.count)) : t.inv.detail.weightOne(kgText(unit)));
  el.append(facts);
  if (o.entry.kind === 'item') {
    const p = document.createElement('p');
    p.className = 'inv-detail__desc';
    p.textContent = t.soldier.items[o.entry.id][1];
    el.append(p);
  }
  if (o.compare) {
    const rows = statDeltas(o.compare.before, o.compare.after);
    const h = document.createElement('h4');
    h.textContent = t.inv.detail.effects;
    const ul = document.createElement('ul');
    ul.className = 'inv-detail__deltas';
    for (const r of rows) {
      const li = document.createElement('li');
      li.className = `inv-delta inv-delta--${r.sign}`;
      li.textContent = r.text;
      ul.append(li);
    }
    if (!rows.length) ul.append(Object.assign(document.createElement('li'), { textContent: t.inv.detail.none }));
    el.append(h, ul);
  }
  if (o.neededFor?.length) {
    const h = document.createElement('h4');
    h.textContent = t.inv.detail.neededFor;
    const p = document.createElement('p');
    p.className = 'inv-detail__tags';
    p.textContent = o.neededFor.join(' · ');
    el.append(h, p);
  }
  if (o.actions?.length) {
    const row = document.createElement('div');
    row.className = 'ui-actions';
    for (const a of o.actions) {
      const b = uiButton({ label: a.label, variant: 'secondary', onPress: a.run });
      if (a.disabled) {
        b.setDisabled(true);
        b.el.title = a.disabled;
      }
      row.append(b.el);
    }
    el.append(row);
  }
  return el;
}
