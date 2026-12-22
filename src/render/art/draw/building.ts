import { rng } from '../hash';
import { type Ctx, type Drawer, type PaintParams, U, circle, hex, line, rect, shade, speckle } from './util';

/**
 * Floors, walls, doors, windows and roofs (TASK 9c). Walls and roofs are neutral and get the building
 * tint when stamped; contact shadows and inner edges depend on neighbours and are added when baking.
 * Doors and windows are drawn for an opening that runs left-right; vertical ones are rotated 90 deg.
 */
export const BUILDING_COLORS = {
  wallTop: 0x8e8b85,
  wallLit: 0xb9b6ae,
  frame: 0x2b2824,
  leaf: 0x7b5b3c,
  leafDark: 0x4e3925,
  handle: 0xd8c690,
  threshold: 0x56514a,
  glass: 0x8fb2c2,
  glassLit: 0xd7e8ee,
} as const;

function planks(c: Ctx, p: PaintParams, base: number, plank: number): void {
  const next = rng(p.seed);
  rect(c, 0, 0, U, U, base);
  for (let y = 0; y < U; y += plank) {
    rect(c, 0, y + plank - 0.8, U, 0.8, shade(base, -0.35));
    const off = ((y / plank + p.variant) % 3) * 10;
    rect(c, off, y, 0.8, plank, shade(base, -0.3));
    rect(c, 0, y, U, 0.6, shade(base, 0.08 + next() * 0.06));
  }
}

function tiles(c: Ctx, base: number, size: number, grout: number, alt?: number): void {
  rect(c, 0, 0, U, U, base);
  for (let y = 0; y < U; y += size) {
    for (let x = 0; x < U; x += size) {
      if (alt !== undefined && ((x + y) / size) % 2 === 1) rect(c, x, y, size, size, alt);
      rect(c, x, y + size - 0.7, size, 0.7, grout);
      rect(c, x + size - 0.7, y, 0.7, size, grout);
    }
  }
}

const floors: Record<string, Drawer> = {
  'floor.wood': (c, p) => planks(c, p, p.variant ? 0x6e5236 : 0x765a3c, 6.4),
  'floor.tile': (c, p) => tiles(c, p.variant ? 0x9c9a92 : 0xa5a39b, 16, 0x6c6a64),
  'floor.clinic': (c, p) => tiles(c, p.variant ? 0xaab3b2 : 0xb3bbba, 10.67, 0x7f8988),
  'floor.linoleum': (c, p) => {
    rect(c, 0, 0, U, U, p.variant ? 0x6f7477 : 0x767b7e);
    speckle(c, U, U, rng(p.seed), 0x50555a, 30, 0.6);
  },
  'floor.checker': (c) => tiles(c, 0x8f8a7f, 16, 0x5b5750, 0x5f6a63),
  'floor.concrete': (c, p) => {
    const next = rng(p.seed);
    rect(c, 0, 0, U, U, 0x66645f);
    speckle(c, U, U, next, 0x4a4844, 36, 0.6, 1.6);
    if (p.variant === 2) circle(c, 8 + next() * 16, 8 + next() * 16, 6, 0x3f3b35, 0.35); // oil stain
    rect(c, 0, U - 0.7, U, 0.7, 0x4b4945);
  },
  'floor.carpet': (c, p) => {
    rect(c, 0, 0, U, U, p.variant ? 0x5c4b4a : 0x4f5360);
    speckle(c, U, U, rng(p.seed), 0x2e2c2e, 60, 0.35, 0.9);
  },
};

const wall: Drawer = (c, p) => {
  rect(c, 0, 0, U, U, BUILDING_COLORS.wallTop);
  speckle(c, U, U, rng(p.seed), shade(BUILDING_COLORS.wallTop, -0.12), 18, 0.5, 1.4);
};

const door: Drawer = (c, p) => {
  const B = BUILDING_COLORS;
  rect(c, 0, 0, U, U, B.threshold); // threshold strip under the opening
  rect(c, 0, 12, U, 8, shade(B.threshold, -0.2));
  rect(c, 0, 9, 3, 14, B.frame); // jambs
  rect(c, U - 3, 9, 3, 14, B.frame);
  if (p.state === 'open') {
    // Leaf swung 90 deg against the left jamb, swing arc dashed.
    rect(c, 3, 13, 3.2, U - 13, B.leafDark);
    rect(c, 3, 13, 1, U - 13, B.leaf);
    c.setLineDash([2, 2]);
    c.beginPath();
    c.arc(4.5, 16, U - 9, -Math.PI / 2 + 0.15, 0);
    c.strokeStyle = hex(B.leaf, 0.55);
    c.lineWidth = 0.9;
    c.stroke();
    c.setLineDash([]);
    return;
  }
  rect(c, 3, 13, U - 6, 6, B.leaf); // leaf across the opening
  rect(c, 3, 13, U - 6, 1.1, shade(B.leaf, 0.25));
  rect(c, 3, 18, U - 6, 1, B.leafDark);
  circle(c, U - 8, 16, 1.4, B.handle);
};

const windowArt: Drawer = (c) => {
  const B = BUILDING_COLORS;
  rect(c, 0, 0, U, U, B.wallTop); // wall mass above and below the pane
  rect(c, 0, 0, U, 1.2, B.wallLit);
  rect(c, 1, 11, U - 2, 10, B.frame);
  rect(c, 2.5, 12.5, U - 5, 7, B.glass);
  line(c, 6, 19, 14, 13, B.glassLit, 1.1, 0.8); // reflection
  line(c, 16, 19, 20, 16, B.glassLit, 0.8, 0.6);
  rect(c, U / 2 - 0.6, 12.5, 1.2, 7, B.frame); // mullion
};

function roofBase(c: Ctx, p: PaintParams, base: number): () => number {
  const next = rng(p.seed);
  rect(c, 0, 0, U, U, shade(base, (p.variant - 1) * 0.03));
  return next;
}

const roofs: Record<string, Drawer> = {
  'roof.flat': (c, p) => {
    const next = roofBase(c, p, 0x8a8884);
    speckle(c, U, U, next, 0x6a6864, 50, 0.6, 1.3);
    speckle(c, U, U, next, 0xa8a6a0, 30, 0.6, 1.1);
    if (p.variant === 2) rect(c, 10, 10, 9, 9, 0x5e5c58); // vent box
  },
  'roof.tar': (c, p) => {
    roofBase(c, p, 0x55585a);
    for (let y = 7; y < U; y += 8) rect(c, 0, y, U, 0.9, 0x3c3e40);
    if (p.variant === 1) circle(c, 22, 10, 3, 0x2f3133);
  },
  'roof.metal': (c, p) => {
    roofBase(c, p, 0x8f9599);
    for (let x = 0; x < U; x += 4) {
      rect(c, x, 0, 1.2, U, 0xb1b7bb);
      rect(c, x + 2.4, 0, 0.9, U, 0x6c7276);
    }
  },
  'roof.tile': (c, p) => {
    roofBase(c, p, 0x8d5f4c);
    for (let y = 0; y < U; y += 5.3) {
      rect(c, 0, y + 4.3, U, 1, 0x5f3d30);
      for (let x = ((y / 5.3) % 2) * 4; x < U; x += 8) rect(c, x, y, 0.8, 5.3, 0x6b4537);
    }
  },
};

export const BUILDING_DRAWERS = {
  ...floors,
  wall,
  door,
  window: windowArt,
  ...roofs,
} as Record<'floor.wood' | 'floor.tile' | 'floor.clinic' | 'floor.linoleum' | 'floor.checker' | 'floor.concrete' | 'floor.carpet' | 'wall' | 'door' | 'window' | 'roof.flat' | 'roof.tar' | 'roof.metal' | 'roof.tile', Drawer>;
