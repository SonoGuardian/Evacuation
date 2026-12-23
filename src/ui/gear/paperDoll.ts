import type { SoldierState } from '../../sim/run/types';
import { t } from '../../i18n/en';
import { el } from '../dom';
import type { CellVM } from '../inventory/cellView';
import type { GridHandlers } from '../inventory/itemGrid';
import { itemCellEl } from '../inventory/itemCell';
import type { DollSlotVM } from './gearVM';

/** Doll drawing units (data anchors are in a 100 x 160 box) and the cell column layout. */
const SCALE = 1.6;
const CELL = 56;
const GAP = 6;
const SVG = 'http://www.w3.org/2000/svg';

/** Cell tops for one side: in anchor order, pushed down so cells never overlap. Pure. */
export function columnTops(anchorsY: readonly number[]): number[] {
  const out: number[] = [];
  let prev = -Infinity;
  for (const y of anchorsY) {
    const top = Math.max(0, y * SCALE - CELL / 2, prev + CELL + GAP);
    out.push(top);
    prev = top;
  }
  return out;
}

function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

/** Front-view schematic silhouette, procedural (no art pack yet; `gear.doll.*` keys reserved). */
function silhouette(g: SVGGElement): void {
  const body = { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', 'stroke-width': 1.2 };
  g.append(
    node('circle', { cx: 50, cy: 16, r: 10, ...body }),
    node('path', { d: 'M38 30 Q50 26 62 30 L70 38 L74 82 L66 84 L63 48 L63 92 L37 92 L37 48 L34 84 L26 82 L30 38 Z', ...body }),
    node('path', { d: 'M37 92 L63 92 L62 150 L53 150 L50 104 L47 150 L38 150 Z', ...body }),
    node('rect', { x: 36, y: 148, width: 12, height: 6, rx: 2, ...body }),
    node('rect', { x: 52, y: 148, width: 12, height: 6, rx: 2, ...body }),
  );
}

export interface DollHandles {
  el: HTMLElement;
  cells: CellVM[];
}

/**
 * Paper doll (TASK 15e): silhouette in the middle, slot cells in two columns, each joined to its
 * anchor on the body by a thin line. Cells are ordinary inventory cells, so pick/place works the same.
 */
export function paperDoll(s: SoldierState, slots: readonly DollSlotVM[], width: number, h: GridHandlers): DollHandles {
  const left = slots.filter((x) => x.side === 'left').sort((a, b) => a.anchor[1] - b.anchor[1]);
  const right = slots.filter((x) => x.side === 'right').sort((a, b) => a.anchor[1] - b.anchor[1]);
  const lt = columnTops(left.map((x) => x.anchor[1]));
  const rt = columnTops(right.map((x) => x.anchor[1]));
  const height = Math.max(160 * SCALE, ...lt.map((y) => y + CELL), ...rt.map((y) => y + CELL));
  const w = Math.max(280, width);
  const figW = 100 * SCALE;
  const figX = (w - figW) / 2;
  const wrap = el('div', 'gear-doll');
  wrap.style.width = `${w}px`;
  wrap.style.height = `${height}px`;
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', t.inv.gear.doll(s.callsign));
  const svg = node('svg', { width: w, height, viewBox: `0 0 ${w} ${height}`, 'aria-hidden': 'true', class: 'gear-doll__svg' });
  const fig = node('g', { transform: `translate(${figX} 0) scale(${SCALE})` });
  silhouette(fig);
  svg.append(fig);
  const place = (list: DollSlotVM[], tops: number[], side: 'left' | 'right') => {
    list.forEach((slot, i) => {
      const x = side === 'left' ? 0 : w - CELL;
      const ax = figX + slot.anchor[0] * SCALE;
      const ay = slot.anchor[1] * SCALE;
      const cx = side === 'left' ? CELL : w - CELL;
      const cy = tops[i] + CELL / 2;
      svg.append(
        node('line', { x1: cx, y1: cy, x2: ax, y2: ay, class: `gear-doll__line${slot.enabled ? '' : ' is-off'}` }),
        node('circle', { cx: ax, cy: ay, r: 2.5, class: 'gear-doll__dot' }),
      );
      const cellEl = itemCellEl(slot.cell);
      cellEl.classList.add('gear-doll__cell');
      cellEl.style.left = `${x}px`;
      cellEl.style.top = `${tops[i]}px`;
      cellEl.setAttribute('aria-label', `${slot.label}: ${cellEl.getAttribute('aria-label') ?? ''}`);
      const cap = el('span', 'gear-doll__label', slot.label);
      cap.style.left = side === 'left' ? `${CELL + 4}px` : '';
      cap.style.right = side === 'right' ? `${CELL + 4}px` : '';
      cap.style.top = `${tops[i] - 2}px`;
      wire(cellEl, slot.cell, h);
      wrap.append(cellEl, cap);
    });
  };
  wrap.append(svg);
  place(left, lt, 'left');
  place(right, rt, 'right');
  return { el: wrap, cells: slots.map((x) => x.cell) };
}

/** Same pointer and key behaviour as grid cells (tap, double tap, long press / `i`, drop target). */
function wire(b: HTMLButtonElement, c: CellVM, h: GridHandlers): void {
  let timer = 0;
  let long = false;
  let last = 0;
  b.addEventListener('pointerdown', () => {
    long = false;
    timer = window.setTimeout(() => {
      long = true;
      if (c.entry) h.details(c);
    }, 450);
  });
  const stop = () => clearTimeout(timer);
  b.addEventListener('pointerup', stop);
  b.addEventListener('pointercancel', stop);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') h.cancel();
    if ((e.key === 'i' || e.key === 'I') && c.entry) h.details(c);
  });
  b.addEventListener('click', () => {
    if (long) return void (long = false);
    const now = performance.now();
    if (now - last < 300 && c.entry) {
      last = 0;
      return void h.double(c);
    }
    last = now;
    h.tap(c);
  });
}
