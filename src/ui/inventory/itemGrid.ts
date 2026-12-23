import { gridLayout, gridMove } from './gridLayout';
import type { CellVM } from './cellView';
import { itemCellEl } from './itemCell';

/** What a grid reports back; the screen decides what a tap means (pick, place, open details). */
export interface GridHandlers {
  tap(c: CellVM): void;
  double(c: CellVM): void;
  details(c: CellVM): void;
  drop(fromKey: string, to: CellVM): void;
  cancel(): void;
  /** Finds a cell on the whole screen by key, so drags work across grids. */
  lookup(key: string): CellVM | undefined;
}

const LONG_MS = 450;
const DOUBLE_MS = 300;
const DRAG_PX = 8;

/**
 * A grid of cells (TASK 15c). Rows grow with content; arrow keys move focus, Enter taps, Esc
 * cancels, `i` opens details. Pointer: tap, double tap, long press (details) and drag with a ghost.
 */
export function itemGrid(title: string, cells: CellVM[], columns: number, h: GridHandlers, extra?: HTMLElement): HTMLElement {
  const sec = document.createElement('section');
  sec.className = 'inv-grid-sec';
  const head = document.createElement('h3');
  head.className = 'inv-grid-sec__title';
  head.textContent = title;
  if (extra) head.append(extra);
  const grid = document.createElement('div');
  grid.className = 'inv-grid';
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-label', title);
  const lay = gridLayout(cells.length, columns);
  grid.style.setProperty('--inv-cols', String(lay.columns));
  const els = cells.map((c, i) => {
    const el = itemCellEl(c);
    el.tabIndex = i === 0 ? 0 : -1;
    wire(el, c, h);
    return el;
  });
  grid.addEventListener('keydown', (e) => {
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    if (e.key === 'Escape') return void h.cancel();
    if (e.key === 'i' || e.key === 'I') return void h.details(cells[i]);
    const j = gridMove(i, e.key, lay.columns, els.length);
    if (j !== i) {
      e.preventDefault();
      els[i].tabIndex = -1;
      els[j].tabIndex = 0;
      els[j].focus();
    }
  });
  grid.append(...els);
  sec.append(head, grid);
  return sec;
}

function wire(el: HTMLButtonElement, c: CellVM, h: GridHandlers): void {
  let timer = 0;
  let long = false;
  let lastTap = 0;
  let start: { x: number; y: number; id: number } | null = null;
  let ghost: HTMLElement | null = null;
  el.addEventListener('pointerdown', (e) => {
    long = false;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    timer = window.setTimeout(() => {
      long = true;
      h.details(c);
    }, LONG_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (!start || !c.entry || c.state === 'locked') return;
    if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_PX) {
      clearTimeout(timer);
      el.setPointerCapture(start.id);
      ghost = el.cloneNode(true) as HTMLElement;
      ghost.classList.add('inv-ghost');
      document.body.append(ghost);
    }
    if (ghost) ghost.style.transform = `translate(${e.clientX - 28}px, ${e.clientY - 28}px)`;
  });
  const end = (e: PointerEvent) => {
    clearTimeout(timer);
    if (ghost) {
      ghost.remove();
      ghost = null;
      start = null;
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.inv-cell');
      const target = under?.dataset.key ? h.lookup(under.dataset.key) : undefined;
      if (target) h.drop(c.key, target);
      long = true;
    }
    start = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', () => {
    clearTimeout(timer);
    ghost?.remove();
    ghost = null;
    start = null;
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', () => {
    if (long) return void (long = false);
    const now = performance.now();
    if (now - lastTap < DOUBLE_MS && c.entry) {
      lastTap = 0;
      return void h.double(c);
    }
    lastTap = now;
    h.tap(c);
  });
}
