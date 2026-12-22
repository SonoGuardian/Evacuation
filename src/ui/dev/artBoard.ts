import { ART_KIND_IDS, type ArtKind, artKind } from '../../data/art/kinds';
import { activePack } from '../../data/art';
import { t } from '../../i18n/en';
import { loadedPack } from '../../render/art/active';
import { artCoverage } from '../../render/art/coverage';
import { ALL_MARKER_IDS, paintMarker } from '../../render/art/draw/markers';
import { U } from '../../render/art/draw/util';
import { gradePixels, gradingMatrix } from '../../render/art/grading';
import { PROCEDURAL_PACK } from '../../render/art/proceduralPack';
import { activeGrading } from '../../render/gradingView';
import { uiButton } from '../components/button';
import { el } from '../dom';

/** On-screen tile sizes the board shows each sprite at (the 32 px logical tile at zoom 0.5, 1, 2). */
const SIZES = [16, 32, 64] as const;
const GROUNDS: ArtKind[] = ['ground.road', 'ground.sidewalk', 'ground.lot', 'ground.grass', 'ground.alley', 'floor.wood', 'floor.tile'];

interface BoardState {
  ground: ArtKind;
  grim: boolean;
  grey: boolean;
}

/**
 * Art board (TASK 9i): every ArtKind with every variant and state, at three sizes, on a chosen ground,
 * graded Grim or Original, with a flag for whether a sprite or the procedural fallback drew it.
 * Dev preview route `?screen=artboard`.
 */
export function artBoard(root: HTMLElement): void {
  const state: BoardState = { ground: 'ground.road', grim: true, grey: false };
  const board = el('div', 'artboard');
  const body = el('div', 'artboard-body');
  const coverage = new Map(artCoverage(activePack()).map((r) => [r.kind, r]));
  const s = t.art.board;

  const bar = el('div', 'artboard-bar');
  const ground = el('select', 'artboard-select');
  ground.setAttribute('aria-label', s.ground);
  for (const g of GROUNDS) ground.append(new Option(t.art.legend.kinds[g]?.[0] ?? g, g));
  ground.addEventListener('change', () => {
    state.ground = ground.value as ArtKind;
    draw();
  });
  const grim = toggle(s.grim, s.original, () => (state.grim = !state.grim), () => state.grim);
  const grey = toggle(s.greyOn, s.greyOff, () => (state.grey = !state.grey), () => state.grey);
  const total = [...coverage.values()];
  const summary = el('span', 'artboard-summary', s.summary(total.filter((r) => r.source !== 'procedural').length, total.length));
  bar.append(el('strong', '', s.title), ground, grim, grey, summary);
  board.append(bar, body);
  root.replaceChildren(board);
  draw();

  function toggle(on: string, off: string, flip: () => void, get: () => boolean): HTMLButtonElement {
    const b = uiButton({
      label: get() ? on : off,
      onPress: () => {
        flip();
        b.setLabel(get() ? on : off);
        draw();
      },
    });
    return b.el;
  }

  function draw(): void {
    board.style.filter = state.grey ? 'grayscale(1)' : '';
    const matrix = state.grim ? gradingMatrix(activeGrading('grim')) : null;
    const rows: HTMLElement[] = [];
    const markers = el('section', 'artboard-kind');
    markers.append(el('h3', '', s.markers));
    const mrow = el('div', 'artboard-cells');
    for (const id of ALL_MARKER_IDS) mrow.append(cell(id, (c, px) => paintOn(c, px, 1, 1, (ctx) => (ctx.scale(px / U, px / U), paintMarker(ctx, id))), matrix));
    markers.append(mrow);
    rows.push(markers);
    for (const kind of ART_KIND_IDS) {
      const def = artKind(kind);
      const cov = coverage.get(kind);
      const sec = el('section', 'artboard-kind');
      const head = el('h3', '', kind);
      head.append(el('span', `artboard-flag ${cov?.source ?? 'procedural'}`, s.source[cov?.source ?? 'procedural']));
      sec.append(head);
      const cells = el('div', 'artboard-cells');
      for (let v = 0; v < Math.max(1, def.variants); v++) {
        for (const st of def.states.length ? def.states : ['']) {
          const label = `v${v}${st && st !== 'default' ? ` · ${st}` : ''}`;
          cells.append(cell(label, (c, px) => paintOn(c, px, def.size.w, def.size.h, (ctx) => paintKind(ctx, kind, v, st, px)), matrix, def.size.w, def.size.h));
        }
      }
      sec.append(cells);
      rows.push(sec);
    }
    body.replaceChildren(...rows);
  }

  function cell(label: string, paint: (c: HTMLCanvasElement, tilePx: number) => void, matrix: number[] | null, w = 1, h = 1): HTMLElement {
    const box = el('figure', 'artboard-cell');
    const sizes = el('div', 'artboard-sizes');
    for (const px of SIZES) {
      const c = document.createElement('canvas');
      paint(c, px);
      if (matrix) grade(c, matrix);
      c.style.width = `${px * w}px`;
      c.style.height = `${px * h}px`;
      sizes.append(c);
    }
    box.append(sizes, el('figcaption', '', label));
    return box;
  }

  /** Ground under the sprite, then the sprite, at 2x for crisp edges. */
  function paintOn(c: HTMLCanvasElement, px: number, w: number, h: number, fn: (ctx: CanvasRenderingContext2D) => void): void {
    c.width = px * w * 2;
    c.height = px * h * 2;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(2, 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        ctx.save();
        ctx.translate(x * px, y * px);
        paintKind(ctx, state.ground, (x + y) % 2, 'default', px);
        ctx.restore();
      }
    }
    fn(ctx);
  }
}

function paintKind(ctx: CanvasRenderingContext2D, kind: ArtKind, variant: number, st: string, px: number): void {
  const def = artKind(kind);
  const req = { kind, variant, state: st || def.states[0] || '', tilesW: def.size.w, tilesH: def.size.h, tilePx: px };
  const pack = loadedPack();
  if (!(pack?.has(kind, variant, req.state) && pack.paint(ctx, req))) PROCEDURAL_PACK.paint(ctx, req);
}

function grade(c: HTMLCanvasElement, matrix: number[]): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  gradePixels(img.data, matrix);
  ctx.putImageData(img, 0, 0);
}
