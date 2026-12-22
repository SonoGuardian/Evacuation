import type { Grading } from '../../data/visuals';

/**
 * Colour grading maths (TASK 9b), pure so it is tested. A 4 x 5 colour matrix in Phaser's layout
 * (row-major, offsets in 0..255): saturation, then contrast, then a per-channel tint.
 * WebGL applies it as a camera post effect; the Canvas renderer applies `gradePixels` to textures.
 */
export type ColorMatrix = number[];

const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;

export function gradingMatrix(g: Grading): ColorMatrix {
  const s = 1 + g.saturation;
  const sat = [
    LR * (1 - s) + s, LG * (1 - s), LB * (1 - s), 0, 0,
    LR * (1 - s), LG * (1 - s) + s, LB * (1 - s), 0, 0,
    LR * (1 - s), LG * (1 - s), LB * (1 - s) + s, 0, 0,
    0, 0, 0, 1, 0,
  ];
  const v = 1 + g.contrast;
  const o = -0.5 * (v - 1) * 255;
  const con = [v, 0, 0, 0, o, 0, v, 0, 0, o, 0, 0, v, 0, o, 0, 0, 0, 1, 0];
  const [tr, tg, tb] = g.tint;
  const tint = [tr, 0, 0, 0, 0, 0, tg, 0, 0, 0, 0, 0, tb, 0, 0, 0, 0, 0, 1, 0];
  return multiply(tint, multiply(con, sat));
}

/** a * b (apply b first, then a). */
export function multiply(a: ColorMatrix, b: ColorMatrix): ColorMatrix {
  const out = new Array<number>(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let sum = c === 4 ? a[r * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) sum += a[r * 5 + k] * b[k * 5 + c];
      out[r * 5 + c] = sum;
    }
  }
  return out;
}

export function isIdentity(m: ColorMatrix): boolean {
  return m.every((v, i) => Math.abs(v - (i % 6 === 0 && i < 20 ? 1 : 0)) < 1e-9);
}

/** Apply a matrix to one RGB colour (0..255 each), clamped. */
export function gradeRgb(m: ColorMatrix, r: number, g: number, b: number): [number, number, number] {
  const ch = (row: number) => Math.max(0, Math.min(255, Math.round(m[row] * r + m[row + 1] * g + m[row + 2] * b + m[row + 4])));
  return [ch(0), ch(5), ch(10)];
}

/** Grade RGBA pixel data in place (Canvas renderer fallback). Alpha is left as it is. */
export function gradePixels(data: Uint8ClampedArray, m: ColorMatrix): void {
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = gradeRgb(m, data[i], data[i + 1], data[i + 2]);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Multiply a tint into RGBA pixel data in place. */
export function tintPixels(data: Uint8ClampedArray, rgb: number): void {
  const tr = ((rgb >> 16) & 255) / 255;
  const tg = ((rgb >> 8) & 255) / 255;
  const tb = (rgb & 255) / 255;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(data[i] * tr);
    data[i + 1] = Math.round(data[i + 1] * tg);
    data[i + 2] = Math.round(data[i + 2] * tb);
  }
}
