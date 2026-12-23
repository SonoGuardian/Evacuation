import type { PropShape } from '../../data/shelterRooms';
import { SP } from './shelterPalette';

/**
 * Procedural prop drawers (TASK 14c/14g fallback): simple primitives in the shelter palette, one per
 * prop shape, drawn into a Canvas2D context in cell space (the caller has applied the scale).
 */
type Ctx = CanvasRenderingContext2D;
type Draw = (c: Ctx, x: number, y: number, w: number, h: number) => void;

const box = (c: Ctx, x: number, y: number, w: number, h: number, fill: string, line?: string) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
};
const line = (c: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 1.5) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
};
const circle = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const legs = (c: Ctx, x: number, y: number, w: number, h: number, top: number) => {
  box(c, x + 2, y + top, 3, h - top, SP.woodDark);
  box(c, x + w - 5, y + top, 3, h - top, SP.woodDark);
};
const shelves = (c: Ctx, x: number, y: number, w: number, h: number, n: number, frame: string) => {
  box(c, x, y, 3, h, frame);
  box(c, x + w - 3, y, 3, h, frame);
  for (let i = 0; i <= n; i++) box(c, x, y + (h - 3) * (i / n), w, 3, frame);
};

const DRAW: Record<PropShape, Draw> = {
  table: (c, x, y, w, h) => {
    box(c, x, y, w, 5, SP.wood);
    legs(c, x, y, w, h, 5);
  },
  radio: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.olive, SP.metalDark);
    circle(c, x + w * 0.3, y + h * 0.55, Math.min(w, h) * 0.18, SP.metalDark);
    line(c, x + w - 4, y, x + w - 2, y - h * 0.6, SP.metal, 1);
    box(c, x + w * 0.55, y + h * 0.3, w * 0.3, 3, SP.screen);
  },
  lamp: (c, x, y, w, h) => {
    line(c, x + w / 2, y, x + w / 2, y + h - 8, SP.metalDark, 1);
    c.fillStyle = SP.metal;
    c.beginPath();
    c.moveTo(x, y + h - 4);
    c.lineTo(x + w, y + h - 4);
    c.lineTo(x + w * 0.7, y + h - 10);
    c.lineTo(x + w * 0.3, y + h - 10);
    c.fill();
    circle(c, x + w / 2, y + h - 3, 3, SP.lamp);
  },
  map: (c, x, y, w, h) => {
    box(c, x, y, w, h * 0.5, SP.paper);
    line(c, x + 4, y + 3, x + w - 6, y + h * 0.4, SP.woodDark, 1);
  },
  pins: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.paper, SP.woodDark);
    line(c, x + 6, y + h * 0.7, x + w * 0.6, y + h * 0.3, SP.olive, 1);
    for (const [px, py] of [[0.2, 0.3], [0.5, 0.6], [0.75, 0.25], [0.35, 0.8]]) circle(c, x + w * px, y + h * py, 2, SP.red);
  },
  board: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.woodDark);
    for (let i = 0; i < 4; i++) box(c, x + 4 + (i % 2) * (w / 2 - 2), y + 4 + Math.floor(i / 2) * (h / 2 - 2), w / 2 - 6, h / 2 - 6, SP.paper);
  },
  antenna: (c, x, y, w, h) => {
    line(c, x + w * 0.2, y, x + w * 0.3, y + h, SP.metalDark, 1.5);
    line(c, x + w * 0.6, y, x + w * 0.5, y + h, SP.metalDark, 1.5);
    line(c, x + w * 0.9, y, x + w * 0.7, y + h * 0.9, SP.rust, 1);
  },
  monitor: (c, x, y, w, h) => {
    box(c, x, y, w, h * 0.75, SP.metalDark);
    box(c, x + 3, y + 3, w - 6, h * 0.75 - 6, SP.screen);
    box(c, x + w / 2 - 3, y + h * 0.75, 6, h * 0.25, SP.metalDark);
  },
  crate: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.wood, SP.woodDark);
    line(c, x + 1, y + 1, x + w - 1, y + h - 1, SP.woodDark, 1);
    line(c, x + w - 1, y + 1, x + 1, y + h - 1, SP.woodDark, 1);
  },
  tarp: (c, x, y, w, h) => {
    c.fillStyle = SP.olive;
    c.beginPath();
    c.moveTo(x, y + h);
    c.quadraticCurveTo(x + w * 0.2, y, x + w * 0.5, y + h * 0.15);
    c.quadraticCurveTo(x + w * 0.8, y, x + w, y + h);
    c.fill();
  },
  shelf: (c, x, y, w, h) => shelves(c, x, y, w, h, 3, SP.metalDark),
  rack: (c, x, y, w, h) => {
    shelves(c, x, y, w, h, 4, SP.rust);
    for (let i = 0; i < 4; i++) box(c, x + 6 + (i % 2) * (w / 2 - 4), y + (h / 4) * i + 6, w / 2 - 10, h / 4 - 9, SP.wood, SP.woodDark);
  },
  pallet: (c, x, y, w, h) => {
    box(c, x, y, w, h * 0.4, SP.woodDark);
    box(c, x, y + h * 0.6, w, h * 0.4, SP.woodDark);
    box(c, x + w * 0.45, y, w * 0.1, h, SP.woodDark);
  },
  bench: (c, x, y, w, h) => {
    box(c, x, y, w, 6, SP.woodDark);
    legs(c, x, y, w, h, 6);
    box(c, x + 6, y + h - 10, w - 12, 3, SP.woodDark);
  },
  vice: (c, x, y, w, h) => {
    box(c, x, y, w, h * 0.6, SP.metal);
    box(c, x + w * 0.3, y + h * 0.6, w * 0.4, h * 0.4, SP.metalDark);
  },
  machine: (c, x, y, w, h) => {
    box(c, x, y + h * 0.3, w, h * 0.7, SP.metalDark, SP.metal);
    box(c, x + w * 0.1, y, w * 0.5, h * 0.3, SP.metal);
    circle(c, x + w * 0.75, y + h * 0.55, h * 0.12, SP.rust);
  },
  toolwall: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.woodDark);
    for (let i = 0; i < 6; i++) line(c, x + 6 + i * ((w - 12) / 5), y + 4, x + 6 + i * ((w - 12) / 5), y + h - 6 - (i % 3) * 4, SP.metal, 2);
  },
  partsrack: (c, x, y, w, h) => {
    shelves(c, x, y, w, h, 5, SP.metalDark);
    for (let i = 0; i < 5; i++) circle(c, x + w / 2, y + (h / 5) * i + h / 10, 3, SP.rust);
  },
  welder: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.olive);
    box(c, x - 4, y + h, w + 8, 3, SP.metalDark);
  },
  bunk: (c, x, y, w, h) => {
    box(c, x, y, 3, h, SP.metalDark);
    box(c, x + w - 3, y, 3, h, SP.metalDark);
    box(c, x, y + h - 10, w, 5, SP.cloth);
    if (h > 40) box(c, x, y + 4, w, 5, SP.cloth);
  },
  duffel: (c, x, y, w, h) => {
    c.fillStyle = SP.olive;
    c.beginPath();
    c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    c.fill();
  },
  locker: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.metalDark, SP.metal);
    for (let i = 0; i < 3; i++) box(c, x + 4, y + 6 + i * 4, w - 8, 1.5, SP.metal);
  },
  bed: (c, x, y, w, h) => {
    box(c, x, y + h * 0.3, w, h * 0.4, SP.cloth);
    box(c, x, y, 4, h, SP.woodDark);
    box(c, x + 6, y + h * 0.15, w * 0.25, h * 0.2, SP.white);
  },
  rug: (c, x, y, w, h) => box(c, x, y, w, h, SP.red),
  smalltable: (c, x, y, w, h) => {
    box(c, x, y, w, 4, SP.wood);
    legs(c, x, y, w, h, 4);
  },
  cot: (c, x, y, w, h) => {
    box(c, x, y + h * 0.3, w, h * 0.3, SP.white);
    line(c, x + 2, y + h * 0.6, x + 8, y + h, SP.metalDark, 2);
    line(c, x + w - 2, y + h * 0.6, x + w - 8, y + h, SP.metalDark, 2);
  },
  boxes: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.paper, SP.woodDark);
    box(c, x + w / 2 - 2, y + 2, 4, h - 4, SP.red);
  },
  cabinet: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.white, SP.metalDark);
    line(c, x + w / 2, y + 2, x + w / 2, y + h - 2, SP.metalDark, 1);
    box(c, x + w / 2 - 3, y + 6, 6, 6, SP.red);
  },
  curtain: (c, x, y, w, h) => {
    for (let i = 0; i < 4; i++) box(c, x + i * (w / 4), y, w / 4 - 0.5, h, i % 2 ? SP.white : SP.paper);
  },
  medshelf: (c, x, y, w, h) => {
    shelves(c, x, y, w, h, 3, SP.metalDark);
    for (let i = 0; i < 3; i++) box(c, x + 5, y + (h / 3) * i + 6, w - 10, h / 3 - 10, SP.white, SP.red);
  },
  cans: (c, x, y, w, h) => {
    const n = Math.max(2, Math.floor(w / 8));
    for (let i = 0; i < n; i++) box(c, x + i * (w / n), y, w / n - 1.5, h, i % 2 ? SP.metal : SP.rust);
  },
  jars: (c, x, y, w, h) => {
    box(c, x, y + 3, w, h - 3, SP.olive);
    box(c, x + 1, y, w - 2, 3, SP.metal);
  },
  coldbox: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.white, SP.metalDark);
    box(c, x + 3, y + 4, w - 6, 3, SP.metal);
  },
  ladder: (c, x, y, w, h) => {
    box(c, x, y, 3, h, SP.metal);
    box(c, x + w - 3, y, 3, h, SP.metal);
    for (let i = 8; i < h; i += 10) box(c, x, y + i, w, 2, SP.metal);
  },
  lens: (c, x, y, w, h) => {
    box(c, x, y, w, h, SP.metalDark);
    circle(c, x + w / 2, y + h / 2, h * 0.35, SP.screen);
  },
  periscope: (c, x, y, w, h) => {
    box(c, x + w * 0.3, y, w * 0.4, h, SP.metalDark);
    box(c, x, y + h - 14, w, 10, SP.metal);
    box(c, x + w * 0.1, y + h - 12, w * 0.3, 6, SP.screen);
  },
  sandbag: (c, x, y, w, h) => {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) box(c, x + i * (w / 4) + (r ? w / 8 : 0) - (r ? 2 : 0), y + r * (h / 2), w / 4 - 1, h / 2 - 1, SP.cloth);
  },
  binoculars: (c, x, y, w, h) => {
    circle(c, x + w * 0.3, y + h / 2, h / 2, SP.metalDark);
    circle(c, x + w * 0.7, y + h / 2, h / 2, SP.metalDark);
  },
};

export const PROP_SHAPES = Object.keys(DRAW) as PropShape[];

export function drawProp(c: Ctx, shape: PropShape, x: number, y: number, w: number, h: number): void {
  DRAW[shape](c, x, y, w, h);
}
