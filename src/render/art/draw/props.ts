import { rng } from '../hash';
import { type Ctx, type Drawer, U, circle, line, rect, rrect, shade } from './util';

/**
 * Street and interior props (TASK 9d). Low cover is lighter with a bright top edge; bulky obstacles
 * are darker and heavier. Shadows are added when baking, so drawers paint the object only.
 */
const CONCRETE = 0x8e8b83;
const METAL = 0x5d6266;
const WOOD = 0x6f5438;
const FABRIC = 0x5a5e66;

function topLit(c: Ctx, x: number, y: number, w: number, h: number, color: number): void {
  rrect(c, x, y, w, h, 1.6, color);
  rect(c, x + 1, y + 0.6, w - 2, 1.2, shade(color, 0.35));
  rect(c, x + 1, y + h - 1.4, w - 2, 1, shade(color, -0.35));
}

const jersey: Drawer = (c) => {
  topLit(c, 1, 9, U - 2, 14, CONCRETE);
  rect(c, 1, 15, U - 2, 2, shade(CONCRETE, -0.15));
};

const sandbags: Drawer = (c, p) => {
  const bag = p.variant ? 0x857a5e : 0x8b8466;
  for (const [x, y] of [[1, 9], [11, 9], [21, 9], [6, 16], [16, 16]]) {
    rrect(c, x, y, 10.5, 7.5, 3.2, shade(bag, -0.25));
    rrect(c, x + 0.6, y + 0.4, 9.3, 6, 3, bag);
  }
};

const fence: Drawer = (c) => {
  c.setLineDash([1.2, 1.4]);
  line(c, 0, U / 2, U, U / 2, 0xa8aca8, 1.6, 0.7);
  c.setLineDash([]);
  for (const x of [2, U - 2]) circle(c, x, U / 2, 2, METAL);
};

const rubble: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 17);
  for (let i = 0; i < 4 + p.variant; i++) {
    const w = 7 + next() * 9;
    const h = 5 + next() * 7;
    topLit(c, 2 + next() * (U - w - 4), 2 + next() * (U - h - 4), w, h, shade(CONCRETE, -0.1 - next() * 0.2));
  }
  for (let i = 0; i < 4; i++) line(c, next() * U, next() * U, next() * U, next() * U, 0x4a3c30, 0.8, 0.8); // rebar
};

const dumpster: Drawer = (c) => {
  const green = 0x3f5a48;
  rrect(c, 1.5, 5, U - 3, 22, 2, shade(green, -0.35));
  rrect(c, 2, 5.5, U - 4, 10, 1.5, green); // lid front half
  rrect(c, 2, 16, U - 4, 10, 1.5, shade(green, 0.08)); // lid back half
  rect(c, 2, 15.4, U - 4, 0.8, shade(green, -0.5)); // seam
  rect(c, 5, 6.5, 6, 1.4, shade(green, 0.3));
  rect(c, 21, 6.5, 6, 1.4, shade(green, 0.3));
};

const tree: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 41);
  const leaf = [0x3c4c30, 0x445233, 0x3a472f][p.variant % 3];
  circle(c, U / 2, U / 2, 3, 0x3b2e22); // trunk under the canopy edge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + next();
    circle(c, U / 2 + Math.cos(a) * 8, U / 2 + Math.sin(a) * 8, 7 + next() * 2, shade(leaf, -0.15));
  }
  circle(c, U / 2, U / 2, 10, leaf);
  for (let i = 0; i < 6; i++) circle(c, U / 2 - 4 + next() * 7, U / 2 - 5 + next() * 7, 2.5 + next() * 2, shade(leaf, 0.2), 0.8);
};

const bush: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 43);
  for (let i = 0; i < 5; i++) circle(c, 9 + next() * 14, 9 + next() * 14, 5 + next() * 2, shade(0x465532, next() * 0.2 - 0.1));
};

const pump: Drawer = (c) => {
  rect(c, 8, 4, 16, 24, 0x2c2f31);
  topLit(c, 9, 5, 14, 22, 0x9a5a3e);
  rect(c, 11, 9, 10, 5, 0x22262a); // display
  line(c, 23, 18, 28, 24, 0x1a1a1a, 1.4);
};

const shelf: Drawer = (c, p) => {
  const next = rng(p.seed + 3);
  rect(c, 2, 4, U - 4, U - 8, shade(METAL, -0.2));
  rect(c, 3, 5, U - 6, U - 10, METAL);
  rect(c, 3, U / 2 - 0.5, U - 6, 1, shade(METAL, -0.4));
  for (let x = 4; x < U - 6; x += 4.6) {
    rect(c, x, 6, 3.6, 8, [0x7a6a50, 0x4f6170, 0x7a4c42, 0x8a8a7a][Math.floor(next() * 4)], next() > 0.25 ? 1 : 0);
    rect(c, x, 17.5, 3.6, 8, [0x7a6a50, 0x4f6170, 0x6a7a52][Math.floor(next() * 3)], next() > 0.35 ? 1 : 0);
  }
};

const counter: Drawer = (c) => {
  topLit(c, 1, 8, U - 2, 16, 0x7e7a72);
  rect(c, 6, 11, 8, 6, 0x2b2e31); // register
};

const desk: Drawer = (c, p) => {
  topLit(c, 2, 6, U - 4, 16, WOOD);
  rect(c, 6, 9, 9, 6, 0x1f2326); // monitor / papers
  if (p.variant) rect(c, 18, 10, 7, 8, 0xd8d4c8, 0.85);
  circle(c, U / 2, 26, 3.4, 0x2c2e31); // chair
};

const bed: Drawer = (c) => {
  rect(c, 6, 1, 20, 30, 0x3b3a38);
  rect(c, 7, 2, 18, 28, 0xa7aaa8);
  rrect(c, 9, 3, 14, 5, 2, 0xd6d6d0); // pillow
  rect(c, 7, 12, 18, 18, 0x5f6c78); // blanket
};

const locker: Drawer = (c) => {
  rect(c, 2, 6, U - 4, 20, 0x2f3337);
  for (let x = 3; x < U - 4; x += 9) {
    rect(c, x, 7, 8, 18, 0x6f777d);
    rect(c, x, 7, 8, 1, 0x9ba3a9);
    rect(c, x + 6, 14, 1, 3, 0x2a2e31);
  }
};

const pallet: Drawer = (c, p) => {
  rect(c, 2, 2, U - 4, U - 4, shade(WOOD, -0.2));
  for (let y = 3; y < U - 4; y += 6) rect(c, 3, y, U - 6, 4, WOOD);
  if (p.variant) {
    topLit(c, 5, 5, 11, 10, 0x9a8462);
    topLit(c, 16, 9, 11, 12, 0x8e7856);
  }
};

const table: Drawer = (c, p) => {
  for (const [x, y] of [[4, 4], [24, 4], [4, 24], [24, 24]]) circle(c, x + 2, y + 2, 3, 0x2c2e31);
  topLit(c, 7, 7, 18, 18, p.variant ? WOOD : 0x7b7a74);
};

const sofa: Drawer = (c, p) => {
  const f = p.variant ? FABRIC : 0x6a5446;
  rrect(c, 2, 6, U - 4, 20, 3, shade(f, -0.3));
  rrect(c, 3, 7, U - 6, 6, 2, shade(f, 0.15)); // back
  rrect(c, 5, 14, 10.5, 10, 2, f);
  rrect(c, 16.5, 14, 10.5, 10, 2, f);
};

const cell: Drawer = (c) => {
  rect(c, 0, 0, U, U, 0x2c2f33, 0.6);
  for (let x = 2; x < U; x += 4) line(c, x, 0, x, U, 0x8d959b, 1.2);
  line(c, 0, 3, U, 3, 0x8d959b, 1.6);
  line(c, 0, U - 3, U, U - 3, 0x8d959b, 1.6);
};

export const PROP_DRAWERS = {
  'prop.jersey': jersey,
  'prop.sandbags': sandbags,
  'prop.fence': fence,
  'prop.rubble': rubble,
  'prop.dumpster': dumpster,
  'prop.tree': tree,
  'prop.bush': bush,
  'prop.pump': pump,
  'prop.shelf': shelf,
  'prop.counter': counter,
  'prop.desk': desk,
  'prop.bed': bed,
  'prop.locker': locker,
  'prop.pallet': pallet,
  'prop.table': table,
  'prop.sofa': sofa,
  'prop.cell': cell,
} as const;

