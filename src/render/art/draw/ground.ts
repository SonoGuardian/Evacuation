import { rng } from '../hash';
import { type Ctx, type Drawer, type PaintParams, U, circle, line, rect, shade, speckle } from './util';

/** Ground and decals (TASK 9c). Original colours; grading is applied at render time. */
export const GROUND_COLORS = {
  road: 0x3b3e41,
  alley: 0x45433f,
  sidewalk: 0x6c6a64,
  curb: 0x8a877e,
  lot: 0x57534a,
  grass: 0x4b5a3b,
  parking: 0x3f4245,
  lane: 0xb9ad84,
  crosswalk: 0xb8b6ac,
} as const;

function asphalt(c: Ctx, p: PaintParams, base: number): void {
  const next = rng(p.seed);
  rect(c, 0, 0, U, U, shade(base, (p.variant - 1.5) * 0.008)); // variants differ in detail, barely in tone (no checkerboard)
  speckle(c, U, U, next, shade(base, 0.18), 26, 0.5);
  speckle(c, U, U, next, shade(base, -0.3), 22, 0.5);
}

const road: Drawer = (c, p) => asphalt(c, p, GROUND_COLORS.road);

const alley: Drawer = (c, p) => {
  asphalt(c, p, GROUND_COLORS.alley);
  if (p.variant === 1) rect(c, 6, 9, 14, 11, shade(GROUND_COLORS.alley, -0.12)); // patch
  if (p.variant === 2) rect(c, 18, 3, 9, 22, shade(GROUND_COLORS.alley, 0.06));
};

const sidewalk: Drawer = (c, p) => {
  const base = shade(GROUND_COLORS.sidewalk, (p.variant - 1.5) * 0.01);
  rect(c, 0, 0, U, U, base);
  // Paving slabs: 2 x 2 per tile with dark joints and a light upper-left edge.
  for (const [x, y] of [[0, 0], [16, 0], [0, 16], [16, 16]]) {
    rect(c, x + 0.5, y + 0.5, 15, 1, shade(base, 0.1));
    rect(c, x + 0.5, y + 0.5, 1, 15, shade(base, 0.1));
    rect(c, x, y + 15.2, 16, 0.8, shade(base, -0.28));
    rect(c, x + 15.2, y, 0.8, 16, shade(base, -0.28));
  }
  speckle(c, U, U, rng(p.seed), shade(base, -0.2), 10, 0.4);
};

const lot: Drawer = (c, p) => {
  const next = rng(p.seed);
  rect(c, 0, 0, U, U, GROUND_COLORS.lot);
  speckle(c, U, U, next, shade(GROUND_COLORS.lot, 0.25), 40, 0.6, 1.4);
  speckle(c, U, U, next, shade(GROUND_COLORS.lot, -0.3), 40, 0.6, 1.4);
};

const grass: Drawer = (c, p) => {
  const next = rng(p.seed);
  rect(c, 0, 0, U, U, shade(GROUND_COLORS.grass, (p.variant - 1) * 0.015));
  for (let i = 0; i < 46; i++) {
    const x = next() * U;
    const y = next() * U;
    line(c, x, y, x + (next() - 0.5) * 2, y - 2 - next() * 2, shade(GROUND_COLORS.grass, next() > 0.5 ? 0.2 : -0.25), 0.8, 0.8);
  }
};

const parking: Drawer = (c, p) => {
  asphalt(c, p, GROUND_COLORS.parking);
  rect(c, 0, 0, 1.4, U, GROUND_COLORS.lane, 0.55); // bay line along one side
  if (p.variant === 1) rect(c, 6, 26, 20, 3, shade(GROUND_COLORS.parking, 0.2)); // wheel stop
};

const lane: Drawer = (c) => rect(c, U / 2 - 1, 4, 2, U - 8, GROUND_COLORS.lane, 0.75);

const crosswalk: Drawer = (c) => {
  for (let x = 2; x < U; x += 8) rect(c, x, 1, 4.5, U - 2, GROUND_COLORS.crosswalk, 0.7);
};

/** Curb along the top edge of the texture (rotated per side when placed). */
const curb: Drawer = (c) => {
  rect(c, 0, 0, U, 3, GROUND_COLORS.curb);
  rect(c, 0, 3, U, 1.2, 0x1a1c1e, 0.55);
};

const crack: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 13);
  c.beginPath();
  let x = 4 + next() * 8;
  let y = 4 + next() * 8;
  c.moveTo(x, y);
  for (let i = 0; i < 5; i++) {
    x += 3 + next() * 4;
    y += (next() - 0.3) * 6;
    c.lineTo(x, y);
  }
  c.strokeStyle = 'rgba(15,16,18,0.7)';
  c.lineWidth = 0.9;
  c.stroke();
};

const stain: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 31);
  for (let i = 0; i < 4; i++) circle(c, 10 + next() * 12, 10 + next() * 12, 3 + next() * 6, 0x141210, 0.18);
};

const manhole: Drawer = (c) => {
  circle(c, U / 2, U / 2, 8, 0x26282a);
  circle(c, U / 2, U / 2, 6.6, 0x34373a);
  for (let i = -4; i <= 4; i += 2.6) line(c, U / 2 - 5, U / 2 + i, U / 2 + 5, U / 2 + i, 0x26282a, 0.8);
};

const debris: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 7);
  for (let i = 0; i < 7; i++) rect(c, 4 + next() * 22, 4 + next() * 22, 1.5 + next() * 3, 1.2 + next() * 2.5, next() > 0.5 ? 0x5a574f : 0x2c2a27, 0.85);
};

export const GROUND_DRAWERS = {
  'ground.road': road,
  'ground.alley': alley,
  'ground.sidewalk': sidewalk,
  'ground.lot': lot,
  'ground.grass': grass,
  'ground.parking': parking,
  'decal.lane': lane,
  'decal.crosswalk': crosswalk,
  'decal.curb': curb,
  'decal.crack': crack,
  'decal.stain': stain,
  'decal.manhole': manhole,
  'decal.debris': debris,
} as const;
