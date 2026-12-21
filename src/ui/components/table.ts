export interface TableColumn<R> {
  label: string;
  cell: (row: R) => string | HTMLElement;
  /** Numeric columns align right and use tabular figures. */
  numeric?: boolean;
}

/**
 * Responsive table: a real <table> on wide screens; on narrow screens CSS turns each row into a
 * stacked card using the `data-label` of each cell.
 */
export function table<R>(columns: readonly TableColumn<R>[], rows: readonly R[], className = ''): HTMLElement {
  const t = document.createElement('table');
  t.className = `ui-table${className ? ' ' + className : ''}`;
  const head = t.createTHead().insertRow();
  for (const c of columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = c.label;
    if (c.numeric) th.className = 'num';
    head.append(th);
  }
  const body = t.createTBody();
  for (const r of rows) {
    const tr = body.insertRow();
    for (const c of columns) {
      const td = tr.insertCell();
      td.dataset.label = c.label;
      if (c.numeric) td.className = 'num';
      const v = c.cell(r);
      if (typeof v === 'string') td.textContent = v;
      else td.append(v);
    }
  }
  return t;
}
