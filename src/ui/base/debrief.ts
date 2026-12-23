import { t } from '../../i18n/en';
import type { Settlement } from '../../sim/base/types';
import { sectionTitle } from '../components/card';
import { table } from '../components/table';
import { el } from '../dom';
import { type DebriefRow, debriefVM } from '../viewmodels/debriefVM';

/** Debrief section of the run end screen (TASK 13f/13g): what the shelter got and lost. */
export function debriefSection(s: Settlement): HTMLElement {
  const D = t.base.debrief;
  const vm = debriefVM(s);
  const box = el('section', 'shelter-debrief');
  box.append(sectionTitle(`${D.section}: ${vm.title}`));
  if (vm.rows.length > 0) {
    const num = (f: (r: DebriefRow) => number) => (r: DebriefRow) => (f(r) > 0 ? String(f(r)) : '–');
    box.append(
      table<DebriefRow>(
        [
          { label: D.columns.resource, cell: (r) => r.name },
          { label: D.columns.banked, cell: num((r) => r.banked), numeric: true },
          { label: D.columns.returned, cell: num((r) => r.returned), numeric: true },
          { label: D.columns.lost, cell: num((r) => r.lost), numeric: true },
          { label: D.columns.overflow, cell: num((r) => r.overflow), numeric: true },
        ],
        vm.rows,
      ),
    );
  }
  for (const line of vm.lines) box.append(el('p', '', line));
  return box;
}
