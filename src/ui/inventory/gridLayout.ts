/** Grid layout (TASK 15c): rows grow when items exceed the cells; the rest are empty, dotted cells. */
export interface GridLayout {
  columns: number;
  rows: number;
  cells: number;
  empty: number;
}

export function gridLayout(items: number, columns: number, minCells = 0): GridLayout {
  const cols = Math.max(1, Math.floor(columns));
  const n = Math.max(0, Math.floor(items));
  const rows = Math.max(1, Math.ceil(Math.max(n, minCells) / cols));
  const cells = rows * cols;
  return { columns: cols, rows, cells, empty: cells - n };
}

/** Next focus index for arrow keys in a grid (stays inside; no wrap). */
export function gridMove(index: number, key: string, columns: number, count: number): number {
  const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : key === 'ArrowDown' ? columns : key === 'ArrowUp' ? -columns : 0;
  const next = index + step;
  return step === 0 || next < 0 || next >= count ? index : next;
}
