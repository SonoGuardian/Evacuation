import { artKind } from '../../data/art/kinds';
import type { Swatch } from '../../data/art/types';
import { loadedPack } from './active';
import { paintMarker } from './draw/markers';
import { U } from './draw/util';
import { PROCEDURAL_PACK } from './proceduralPack';

/**
 * Paints a legend / art-board swatch into a DOM canvas from the active pack (procedural fallback),
 * so the legend always shows exactly what the map shows. `px` is the CSS size; drawn at 2x.
 */
export function paintSwatch(canvas: HTMLCanvasElement, s: Swatch, px = 40, scale = 2): void {
  canvas.width = px * scale;
  canvas.height = px * scale;
  canvas.style.width = `${px}px`;
  canvas.style.height = `${px}px`;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, canvas.width, canvas.height);
  if ('marker' in s) {
    c.save();
    c.scale((px * scale) / U, (px * scale) / U);
    paintMarker(c, s.marker);
    c.restore();
    return;
  }
  const def = artKind(s.kind);
  const tiles = Math.max(def.size.w, def.size.h);
  const tilePx = (px * scale) / tiles;
  c.save();
  c.translate(((tiles - def.size.w) * tilePx) / 2, ((tiles - def.size.h) * tilePx) / 2);
  const req = { kind: s.kind, variant: 0, state: s.state || def.states[0] || '', tilesW: def.size.w, tilesH: def.size.h, tilePx };
  const pack = loadedPack();
  if (!(pack?.has(s.kind, 0, req.state) && pack.paint(c, req))) PROCEDURAL_PACK.paint(c, req);
  c.restore();
}
