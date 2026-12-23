import { SHELTER_GEOM } from '../../data/shelterRooms';
import type { TimeOfDay } from '../../ui/base/shelterView';
import { unit } from '../art/hash';
import { cellRect, type GridSize, hatchRect, shaftRect, worldSize } from './geometry';
import { SP } from './shelterPalette';

/**
 * Static layers of the cross-section (TASK 14b/14d), baked once per size and time of day: sky, two
 * ruins strips (parallax), soil and rock, corridors, the elevator shaft and the hatch.
 */
const G = SHELTER_GEOM;

export function paintSky(c: CanvasRenderingContext2D, w: number, time: TimeOfDay): void {
  const [top, bottom] = SP.sky[time];
  const g = c.createLinearGradient(0, 0, 0, G.surfaceH);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, w, G.surfaceH);
}

/** Ruins silhouettes: layer 0 = far (tall, light), 1 = near (low, dark). Width = world width + drift room. */
export function paintRuins(c: CanvasRenderingContext2D, w: number, layer: 0 | 1, seed: number): void {
  const base = G.surfaceH;
  c.fillStyle = layer === 0 ? SP.ruinsFar : SP.ruinsNear;
  let x = -10;
  let i = 0;
  while (x < w + 10) {
    const bw = 24 + unit(i, layer, seed) * (layer === 0 ? 50 : 34);
    const bh = (layer === 0 ? 40 : 18) + unit(i, layer + 5, seed) * (layer === 0 ? 70 : 34);
    c.beginPath();
    c.moveTo(x, base);
    c.lineTo(x, base - bh);
    // Broken roofline.
    const steps = 3;
    for (let k = 1; k <= steps; k++) c.lineTo(x + (bw * k) / steps, base - bh + (unit(i, k + 9, seed) - 0.3) * 14);
    c.lineTo(x + bw, base);
    c.closePath();
    c.fill();
    if (layer === 0) {
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let wy = base - bh + 10; wy < base - 10; wy += 14) for (let wx = x + 5; wx < x + bw - 8; wx += 12) if (unit(wx | 0, wy | 0, seed) > 0.45) c.fillRect(wx, wy, 5, 6);
      c.fillStyle = SP.ruinsFar;
    }
    x += bw + 4 + unit(i, 3, seed) * 16;
    i++;
  }
}

/** Ground line, soil, rock and the corridors + shaft between rooms (rooms themselves are baked separately). */
export function paintUnderground(c: CanvasRenderingContext2D, g: GridSize, seed: number): void {
  const size = worldSize(g);
  c.fillStyle = SP.ground;
  c.fillRect(0, G.surfaceH - 4, size.w, 6);
  c.fillStyle = SP.soil;
  c.fillRect(0, G.surfaceH + 2, size.w, G.groundH);
  for (let i = 0; i < 70; i++) {
    c.fillStyle = SP.soilDots;
    c.fillRect(unit(i, 1, seed) * size.w, G.surfaceH + 4 + unit(i, 2, seed) * (G.groundH - 6), 3, 2);
  }
  c.fillStyle = SP.rock;
  c.fillRect(0, G.surfaceH + G.groundH, size.w, size.h - G.surfaceH - G.groundH);
  c.strokeStyle = SP.rockLine;
  c.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const x = unit(i, 3, seed) * size.w;
    const y = G.surfaceH + G.groundH + unit(i, 4, seed) * (size.h - G.surfaceH - G.groundH);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 8 + unit(i, 5, seed) * 14, y + (unit(i, 6, seed) - 0.5) * 8);
    c.stroke();
  }
  // Corridors: a floor-level passage between neighbours in a row, and from column 0 to the shaft.
  for (let row = 0; row < g.rows; row++) {
    const r0 = cellRect(0, row);
    const y = r0.y + r0.h - 34;
    c.fillStyle = SP.wallDark;
    c.fillRect(G.margin + G.shaftW, y, size.w - 2 * G.margin - G.shaftW, 26);
  }
  const s = shaftRect(g);
  c.fillStyle = SP.shaft;
  c.fillRect(s.x, s.y, s.w, s.h);
  c.fillStyle = SP.shaftRail;
  c.fillRect(s.x + 4, s.y, 3, s.h);
  c.fillRect(s.x + s.w - 7, s.y, 3, s.h);
  for (let y = s.y + 10; y < s.y + s.h; y += 22) c.fillRect(s.x + 4, y, s.w - 8, 2);
}

/** The hatch: a steel lid on a concrete collar at the top of the shaft. */
export function paintHatch(c: CanvasRenderingContext2D, open = false): void {
  const r = hatchRect();
  c.fillStyle = SP.ground;
  c.fillRect(r.x - 6, r.y + r.h - 6, r.w + 12, 8);
  c.fillStyle = SP.hatch;
  if (open) {
    c.fillRect(r.x + r.w - 6, r.y - r.h, 6, r.h * 2);
  } else {
    c.fillRect(r.x, r.y + 4, r.w, r.h - 8);
    c.fillStyle = SP.metalDark;
    c.fillRect(r.x + r.w / 2 - 8, r.y + 1, 16, 4);
  }
}

/** Bake a static layer to a canvas at `res` px per world unit. */
export function bakeLayer(w: number, h: number, res: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * res));
  canvas.height = Math.max(1, Math.ceil(h * res));
  const c = canvas.getContext('2d');
  if (c) {
    c.scale(res, res);
    paint(c);
  }
  return canvas;
}
