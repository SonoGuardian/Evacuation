/**
 * Canvas helpers for the procedural art. Drawers work in tile units of 32 (one tile = 32 x 32),
 * whatever the texture resolution; the caller scales the context.
 */
export type Ctx = CanvasRenderingContext2D;

export interface PaintParams {
  /** Footprint in tiles. */
  w: number;
  h: number;
  variant: number;
  state: string;
  /** Seed for small details (from the variant), stable per texture. */
  seed: number;
}

export type Drawer = (c: Ctx, p: PaintParams) => void;

export const U = 32;

export function hex(rgb: number, alpha = 1): string {
  const r = (rgb >> 16) & 255;
  const g = (rgb >> 8) & 255;
  const b = rgb & 255;
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/** Lighten (amount > 0) or darken (amount < 0) a colour, -1..1. */
export function shade(rgb: number, amount: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  return (f((rgb >> 16) & 255) << 16) | (f((rgb >> 8) & 255) << 8) | f(rgb & 255);
}

/** Multiply two colours channel-wise (tint). */
export function mul(a: number, b: number): number {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function rect(c: Ctx, x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
  c.fillStyle = hex(color, alpha);
  c.fillRect(x, y, w, h);
}

export function rrect(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: number, alpha = 1): void {
  c.fillStyle = hex(color, alpha);
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

export function stroke(c: Ctx, color: number, width: number, alpha = 1): void {
  c.strokeStyle = hex(color, alpha);
  c.lineWidth = width;
  c.stroke();
}

export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, color: number, width: number, alpha = 1): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  stroke(c, color, width, alpha);
}

export function circle(c: Ctx, x: number, y: number, r: number, color: number, alpha = 1): void {
  c.fillStyle = hex(color, alpha);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** Speckle noise over an area (texture grain), deterministic from `next`. */
export function speckle(c: Ctx, w: number, h: number, next: () => number, color: number, count: number, alpha: number, size = 1.2): void {
  c.fillStyle = hex(color, alpha);
  for (let i = 0; i < count; i++) c.fillRect(next() * w, next() * h, size, size);
}

/** Dark outline + light inner edge around a shape path already built on the context. */
export function outlined(c: Ctx, fill: number, dark = 0x0a0c0e, light?: number): void {
  c.fillStyle = hex(fill);
  c.fill();
  c.strokeStyle = hex(dark, 0.9);
  c.lineWidth = 1.6;
  c.stroke();
  if (light !== undefined) {
    c.strokeStyle = hex(light, 0.5);
    c.lineWidth = 0.7;
    c.stroke();
  }
}
