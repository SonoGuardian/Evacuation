import { SHELTER_GEOM } from '../../data/shelterRooms';

/**
 * Shelter cross-section geometry (TASK 14b). Pure: world units (1 = one logical pixel at 1x) for the
 * cells, the shaft and the surface, plus the fitting, scrolling, focus and hit-test maths the scene uses.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GridSize {
  cols: number;
  rows: number;
}

export interface GridCell {
  cellId: string;
  col: number;
  row: number;
}

const G = SHELTER_GEOM;

export function worldSize(g: GridSize): { w: number; h: number } {
  return {
    w: G.margin * 2 + G.shaftW + G.gap + g.cols * G.cellW + (g.cols - 1) * G.gap,
    h: G.surfaceH + G.groundH + g.rows * G.cellH + (g.rows - 1) * G.gap + G.margin,
  };
}

export function cellRect(col: number, row: number): Rect {
  return { x: G.margin + G.shaftW + G.gap + col * (G.cellW + G.gap), y: G.surfaceH + G.groundH + row * (G.cellH + G.gap), w: G.cellW, h: G.cellH };
}

export function shaftRect(g: GridSize): Rect {
  const top = G.surfaceH - G.hatchH;
  return { x: G.margin, y: top, w: G.shaftW, h: worldSize(g).h - G.margin - top };
}

/** The hatch on the surface, drawn at the top of the shaft. */
export function hatchRect(): Rect {
  return { x: G.margin + G.shaftW / 2 - G.hatchW / 2, y: G.surfaceH - G.hatchH, w: G.hatchW, h: G.hatchH };
}

/** Hatch hit area: larger than the drawing so it stays >= 44 css px on a phone. */
export function hatchHitRect(): Rect {
  const r = hatchRect();
  const w = Math.max(r.w, G.hatchHitW);
  const h = Math.max(r.h, G.hatchHitH);
  // Mostly above ground, a little into the shaft top (a thumb lands low).
  return { x: Math.max(0, r.x + r.w / 2 - w / 2), y: r.y + r.h - h + G.hatchHitBelow, w, h };
}

/**
 * Scale (device px per world unit): fit the width; shrink to fit the free height only while cells stay
 * at least `minCellCss` wide; never above `maxScale`. Callers pass device px and the device pixel ratio.
 */
export function fitScale(viewW: number, freeH: number, dpr: number, g: GridSize): number {
  const size = worldSize(g);
  const wFit = viewW / size.w;
  const hFit = freeH / size.h;
  const floor = (G.minCellCss * dpr) / G.cellW;
  return Math.max(0.05, Math.min(wFit, Math.max(hFit, floor), G.maxScale * dpr));
}

/** Scroll limits (device px) for content of height `contentH` between the top and bottom chrome. */
export function scrollLimits(contentH: number, viewH: number, insetTop: number, insetBottom: number): { min: number; max: number } {
  const free = viewH - insetTop - insetBottom;
  if (contentH <= free) {
    const centred = -(insetTop + (free - contentH) / 2);
    return { min: centred, max: centred };
  }
  return { min: -insetTop, max: contentH - viewH + insetBottom };
}

export function clampScroll(y: number, lim: { min: number; max: number }): number {
  return Math.min(lim.max, Math.max(lim.min, y));
}

/** Inertia: velocity after `dt` ms of friction (px per ms); stops under a small threshold. */
export function decayVelocity(v: number, dt: number): number {
  const next = v * Math.pow(G.scrollFriction, dt / 16.67);
  return Math.abs(next) < 0.02 ? 0 : next;
}

export type Hit = { kind: 'cell'; cellId: string } | { kind: 'hatch' } | null;

/** What a world point lands on: a whole cell rectangle, or the hatch. */
export function hitTest(x: number, y: number, cells: readonly GridCell[]): Hit {
  const inside = (r: Rect) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (inside(hatchHitRect())) return { kind: 'hatch' };
  for (const c of cells) if (inside(cellRect(c.col, c.row))) return { kind: 'cell', cellId: c.cellId };
  return null;
}

export type FocusDir = 'left' | 'right' | 'up' | 'down';

/** Arrow-key focus: the nearest cell in that direction (same row/column first); stays put at an edge. */
export function moveFocus(current: string | null, dir: FocusDir, cells: readonly GridCell[]): string | null {
  if (!cells.length) return null;
  const from = cells.find((c) => c.cellId === current);
  if (!from) return cells[0].cellId;
  const [dc, dr] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  const ahead = cells.filter((c) => (dc !== 0 ? Math.sign(c.col - from.col) === dc : Math.sign(c.row - from.row) === dr));
  if (!ahead.length) return from.cellId;
  const score = (c: GridCell) => (dc !== 0 ? Math.abs(c.col - from.col) * 10 + Math.abs(c.row - from.row) : Math.abs(c.row - from.row) * 10 + Math.abs(c.col - from.col));
  return ahead.reduce((a, b) => (score(b) < score(a) ? b : a)).cellId;
}

/** Scroll that keeps a cell visible above a bottom sheet covering `sheetShare` of the view. */
export function nudgeFor(cell: Rect, scale: number, scroll: number, viewH: number, insetTop: number, sheetShare: number): number {
  const top = cell.y * scale - scroll;
  const bottom = (cell.y + cell.h) * scale - scroll;
  const limit = viewH * (1 - sheetShare);
  if (bottom > limit) return scroll + Math.min(bottom - limit, top - insetTop);
  if (top < insetTop) return scroll - (insetTop - top);
  return scroll;
}
