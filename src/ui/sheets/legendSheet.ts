import { t } from '../../i18n/en';
import { paintSwatch } from '../../render/art/swatch';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { legendGroups } from '../viewmodels/legendVM';

/** Map legend (TASK 9g): every marker and map kind with its swatch and one-line rule. */
export function openLegend(): void {
  const body = el('div', 'legend');
  for (const g of legendGroups()) {
    const section = el('section', 'legend-section');
    section.append(el('h3', 'legend-title', g.title));
    for (const row of g.rows) {
      const r = el('div', 'legend-row');
      const sw = el('span', 'legend-swatches');
      for (const s of row.swatches) {
        const canvas = el('canvas', 'legend-swatch');
        paintSwatch(canvas, s);
        sw.append(canvas);
      }
      const text = el('span', 'legend-text');
      text.append(el('strong', '', row.name), el('small', '', row.rule));
      r.append(sw, text);
      section.append(r);
    }
    body.append(section);
  }
  openSheet(t.art.legend.title, body);
}
