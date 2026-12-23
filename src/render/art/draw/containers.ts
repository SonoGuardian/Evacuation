import { type Ctx, type Drawer, type PaintParams, U, circle, hex, rect, rrect, shade } from './util';

/**
 * Containers (TASK 9d), two states each. `unsearched`: bright rim and a warm corner mark (the
 * "something to search" sign used across the game). `searched`: lid open, dimmed, no mark.
 * Trunk and dumpster containers are overlays drawn on top of their car / dumpster prop.
 */
const RIM = 0xf2e2c0;
const MARK = 0xf2e2c0;
const DARK = 0x0b0c0e;

function mark(c: Ctx, p: PaintParams): void {
  if (p.state === 'searched') return;
  c.beginPath();
  c.moveTo(U - 10, 1);
  c.lineTo(U - 1, 1);
  c.lineTo(U - 1, 10);
  c.closePath();
  c.fillStyle = hex(MARK);
  c.fill();
  c.strokeStyle = hex(DARK, 0.9);
  c.lineWidth = 1;
  c.stroke();
}

function rim(c: Ctx, p: PaintParams, x: number, y: number, w: number, h: number): void {
  if (p.state === 'searched') return;
  c.strokeStyle = hex(DARK, 0.9);
  c.lineWidth = 2.4;
  c.strokeRect(x, y, w, h);
  c.strokeStyle = hex(RIM, 0.85);
  c.lineWidth = 1.1;
  c.strokeRect(x, y, w, h);
}

function box(base: number, detail: (c: Ctx, open: boolean, color: number) => void, x = 4, y = 5, w = U - 8, h = U - 10): Drawer {
  return (c, p) => {
    const open = p.state === 'searched';
    const color = open ? shade(base, -0.4) : base;
    rect(c, x, y, w, h, shade(color, -0.35));
    rect(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, color);
    detail(c, open, color);
    rim(c, p, x - 0.5, y - 0.5, w + 1, h + 1);
    mark(c, p);
  };
}

const crate = box(0x8c7350, (c, open, color) => {
  if (open) {
    rect(c, 6, 7, U - 12, U - 14, 0x1d1813); // empty inside
    rect(c, 3, 2, U - 6, 3, shade(color, 0.1)); // lid leaning
    return;
  }
  for (let y = 9; y < U - 6; y += 5) rect(c, 5, y, U - 10, 0.8, shade(color, -0.3));
  c.strokeStyle = hex(shade(color, -0.3));
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(5, 6);
  c.lineTo(U - 5, U - 6);
  c.stroke();
});

const cabinet = box(0x6e6a62, (c, open, color) => {
  rect(c, U / 2 - 0.4, 6, 0.8, U - 12, shade(color, -0.4));
  if (open) rect(c, U / 2, 6, 9, U - 12, 0x1a1a1a);
  else for (const x of [U / 2 - 3, U / 2 + 2]) rect(c, x, U / 2 - 2, 1, 4, 0xc8c4b8);
});

const medcabinet = box(0xc9cbc6, (c, open) => {
  if (open) {
    rect(c, 6, 7, U - 12, U - 14, 0x24272a);
    return;
  }
  rect(c, U / 2 - 1.6, 9, 3.2, 12, 0xa8342a); // red cross
  rect(c, U / 2 - 6, U / 2 - 3.1, 12, 3.2, 0xa8342a);
});

const locker = box(0x5f7079, (c, open, color) => {
  for (let x = 7; x < U - 6; x += 6) rect(c, x, 8, 3, 1, shade(color, -0.4));
  if (open) rect(c, 6, 12, 10, U - 18, 0x15181a);
}, 6, 3, U - 12, U - 6);

const shelf = box(0x77705f, (c, open, color) => {
  rect(c, 5, U / 2 - 0.5, U - 10, 1, shade(color, -0.45));
  if (open) return;
  for (let x = 7; x < U - 8; x += 6) {
    rect(c, x, 8, 4, 6, 0x8a6e48);
    rect(c, x, 18, 4, 6, 0x5f6f4e);
  }
}, 3, 4, U - 6, U - 8);

/** Overlay on the trunk end of a car (rear 40% of the tile). */
const trunk: Drawer = (c, p) => {
  if (p.state === 'searched') {
    rrect(c, 7, U - 13, U - 14, 10, 1.5, 0x121416, 0.9); // trunk lid open, dark inside
    rect(c, 7, U - 15, U - 14, 2, 0x8a8a84, 0.9);
    return;
  }
  rim(c, p, 6, U - 14, U - 12, 11);
  mark(c, p);
};

/** Overlay on a dumpster prop. */
const dumpster: Drawer = (c, p) => {
  if (p.state === 'searched') {
    rect(c, 2.5, 5.5, U - 5, 10, 0x151a17, 0.92); // lid flipped back
    rect(c, 2, 1.5, U - 4, 3.5, 0x2c3a31);
    circle(c, 9, 10, 2, 0x3d3a33);
    return;
  }
  rim(c, p, 1.5, 4.5, U - 3, 23);
  mark(c, p);
};

/** Dropped loot (TASK 13c): a tarp-wrapped bundle and a couple of boxes. */
const pile: Drawer = (c, p) => {
  const open = p.state === 'searched';
  rrect(c, 5, 9, U - 10, U - 15, 3, open ? 0x2a2d26 : 0x4c5440);
  rect(c, 8, 6, 8, 7, open ? 0x2b2a24 : 0x6b5a3e);
  rect(c, U - 15, 13, 8, 6, open ? 0x26282a : 0x5b5f62);
  if (open) return;
  rim(c, p, 4, 5, U - 8, U - 10);
  mark(c, p);
};

/** A fallen soldier's kit (TASK 13c): backpack with webbing straps. */
const cache: Drawer = (c, p) => {
  const open = p.state === 'searched';
  const bag = open ? 0x262b24 : 0x47523d;
  rrect(c, 7, 6, U - 14, U - 12, 4, bag);
  rect(c, 7, U / 2 - 1, U - 14, 2, shade(bag, -0.4));
  rect(c, 11, 6, 2, U - 12, shade(bag, -0.35));
  rect(c, U - 13, 6, 2, U - 12, shade(bag, -0.35));
  if (open) return;
  rim(c, p, 6, 5, U - 12, U - 10);
  mark(c, p);
};

export const CONTAINER_DRAWERS = {
  'container.crate': crate,
  'container.cabinet': cabinet,
  'container.medcabinet': medcabinet,
  'container.locker': locker,
  'container.shelf': shelf,
  'container.trunk': trunk,
  'container.dumpster': dumpster,
  'container.pile': pile,
  'container.cache': cache,
} as const;

