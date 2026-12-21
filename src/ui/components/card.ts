import { type IconName, icon } from '../theme/icons';

/** A surface block. `tone` dims (passed) or marks (danger) the card; never colour alone. */
export function card(className = '', tone: 'default' | 'muted' | 'danger' | 'selected' = 'default'): HTMLElement {
  const c = document.createElement('div');
  c.className = `ui-card ui-card--${tone}${className ? ' ' + className : ''}`;
  return c;
}

export type ChipTone = 'default' | 'accent' | 'success' | 'danger' | 'warning';

/** Small labelled pill, optionally with an icon. */
export function chip(text: string, iconName?: IconName, tone: ChipTone = 'default', title?: string): HTMLElement {
  const c = document.createElement('span');
  c.className = `ui-chip ui-chip--${tone}`;
  if (iconName) c.append(icon(iconName));
  const t = document.createElement('span');
  t.textContent = text;
  c.append(t);
  if (title) c.title = title;
  return c;
}

/** Heading for a section inside a screen. */
export function sectionTitle(text: string): HTMLElement {
  const h = document.createElement('h3');
  h.className = 'ui-section-title';
  h.textContent = text;
  return h;
}

/** A row of `count` risk skulls (1-4) with the number for screen readers and colour-blind players. */
export function riskRow(count: number, label: string): HTMLElement {
  const r = document.createElement('span');
  r.className = 'ui-risk';
  r.setAttribute('aria-label', label);
  r.title = label;
  for (let i = 0; i < 4; i++) {
    const s = icon('skull');
    if (i >= count) s.classList.add('ui-risk__off');
    r.append(s);
  }
  return r;
}

/** <details> disclosure with a styled summary. */
export function disclosure(title: string, body: HTMLElement, open = false): HTMLDetailsElement {
  const d = document.createElement('details');
  d.className = 'ui-disclosure';
  d.open = open;
  const s = document.createElement('summary');
  s.append(icon('chevron', 'icon ui-disclosure__chev'), document.createTextNode(title));
  d.append(s, body);
  return d;
}
