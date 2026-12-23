import { t } from '../../i18n/en';
import { chip } from '../components/card';
import { el } from '../dom';
import { icon } from '../theme/icons';
import type { CostChip, StockItem } from '../viewmodels/shelterVM';
import { getResource } from '../../data/resources';
import type { IconName } from '../theme/icons';

/** Small shared pieces of the shelter screens (TASK 13g). */

/** Cost chips: resource icon + amount, red with "(not enough)" when short. */
export function costRow(cost: readonly CostChip[]): HTMLElement {
  const row = el('div', 'shelter-cost');
  if (cost.length === 0) row.append(chip(t.base.cost.free));
  for (const c of cost) row.append(chip(String(c.amount), getResource(c.id).icon as IconName, c.ok ? 'default' : 'danger', c.text));
  return row;
}

/** Stock strip: icon, amount / cap, near-cap marker. */
export function stockStrip(items: readonly StockItem[], open?: (id: StockItem['id']) => void): HTMLElement {
  const strip = el('ul', 'shelter-stock');
  strip.setAttribute('aria-label', t.base.hub.stock);
  for (const s of items) {
    const li = el('li', `shelter-stock__item${s.nearCap ? ' is-near-cap' : ''}${s.pinned ? ' is-pinned' : ''}`);
    const inner = open ? el('button', 'shelter-stock__btn') : li;
    if (open && inner instanceof HTMLButtonElement) {
      inner.type = 'button';
      inner.setAttribute('aria-label', `${t.inv.storage.openFor(s.label)}: ${s.amount}/${s.cap}${s.nearCap ? `, ${t.base.hub.nearCap}` : ''}${s.pinned ? `, ${t.inv.storage.pinned}` : ''}`);
      inner.addEventListener('click', () => open(s.id));
      li.append(inner);
    }
    li.title = s.nearCap ? `${s.label}: ${t.base.hub.nearCap}` : s.label;
    if (s.pinned) inner.append(icon('flag', 'icon shelter-stock__pin'));
    inner.append(icon(s.icon), el('span', 'shelter-stock__label', s.label), el('span', 'num', `${s.amount}/${s.cap}`));
    if (s.nearCap) inner.append(el('span', 'shelter-stock__flag', '!'));
    strip.append(li);
  }
  return strip;
}

/** Level pips: filled up to `level` of `max`. */
export function pips(level: number, max: number): HTMLElement {
  const p = el('span', 'shelter-pips');
  p.setAttribute('aria-label', t.base.hub.level(level, max));
  for (let i = 1; i <= max; i++) p.append(el('span', i <= level ? 'is-on' : ''));
  return p;
}
