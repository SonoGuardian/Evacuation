import { t } from '../../i18n/en';
import { icon } from '../theme/icons';
import type { CellVM } from './cellView';

/**
 * One inventory cell (TASK 15c). Square button, 56 px default (48 px minimum): icon, count badge,
 * tier pips and a tier border pattern, so tier never depends on colour alone. Empty cells are dotted.
 */
export function itemCellEl(c: CellVM, size: 'md' | 'sm' = 'md'): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `inv-cell inv-cell--${c.state} inv-cell--${size}${c.tier ? ` inv-cell--t${c.tier}` : ''}`;
  b.dataset.key = c.key;
  const state = c.state === 'selected' ? t.inv.cell.picked : c.state === 'target' ? t.inv.cell.target : c.state === 'locked' ? t.inv.cell.locked : '';
  b.setAttribute('aria-label', [c.label, c.tier ? t.inv.cell.tier(c.tier) : '', state, c.reason ?? ''].filter(Boolean).join(', '));
  if (c.state === 'selected') b.setAttribute('aria-pressed', 'true');
  if (c.reason) b.title = c.reason;
  if (c.icon) b.append(icon(c.icon, 'icon inv-cell__icon'));
  if (c.count !== null && (c.count > 1 || c.stack)) {
    const n = document.createElement('span');
    n.className = 'inv-cell__count';
    n.textContent = String(c.count);
    b.append(n);
  }
  if (c.tier) {
    const pips = document.createElement('span');
    pips.className = 'inv-cell__pips';
    pips.setAttribute('aria-hidden', 'true');
    pips.textContent = '•'.repeat(c.tier);
    b.append(pips);
  }
  if (c.state === 'locked') b.append(icon('lock', 'icon inv-cell__lock'));
  if (c.state === 'invalid') b.append(icon('close', 'icon inv-cell__bad'));
  return b;
}
