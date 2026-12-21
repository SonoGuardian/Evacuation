import { type IconName, icon } from '../theme/icons';

export interface StatTileData {
  label: string;
  value: string;
  /** Qualifier or delta under the value ("silent", "-1 soldier"). */
  note?: string;
  noteTone?: 'default' | 'good' | 'bad';
  icon?: IconName;
}

/** Big number + label + optional qualifier. */
export function statTile(d: StatTileData): HTMLElement {
  const t = document.createElement('div');
  t.className = 'ui-stat';
  const label = document.createElement('div');
  label.className = 'ui-stat__label';
  if (d.icon) label.append(icon(d.icon));
  label.append(document.createTextNode(d.label));
  const value = document.createElement('div');
  value.className = 'ui-stat__value num';
  value.textContent = d.value;
  t.append(label, value);
  if (d.note) {
    const n = document.createElement('div');
    n.className = `ui-stat__note ui-stat__note--${d.noteTone ?? 'default'}`;
    n.textContent = d.note;
    t.append(n);
  }
  return t;
}
