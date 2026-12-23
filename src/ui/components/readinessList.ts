import { t } from '../../i18n/en';
import type { FixTarget, ReadinessItem } from '../viewmodels/readinessVM';
import { el } from '../dom';
import { icon, type IconName } from '../theme/icons';
import { uiButton } from './button';

/** Readiness checklist (TASK 15f): icon + level word + text, and a `Fix` button when a target is known. */
export function readinessList(items: readonly ReadinessItem[], fix?: (target: FixTarget) => void): HTMLElement {
  const R = t.inv.ready;
  const list = el('ul', 'readiness');
  list.setAttribute('aria-label', R.title);
  if (!items.length) {
    const li = el('li', 'readiness__item readiness__item--ok');
    li.append(icon('check'), el('span', '', R.allClear));
    list.append(li);
    return list;
  }
  for (const it of items) {
    const li = el('li', `readiness__item readiness__item--${it.level}`);
    li.append(icon(it.icon as IconName), el('strong', 'readiness__level', R.levels[it.level]), el('span', 'readiness__text', it.text));
    if (it.fix && fix) li.append(uiButton({ label: R.fix, variant: 'secondary', onPress: () => fix(it.fix!) }).el);
    list.append(li);
  }
  return list;
}
