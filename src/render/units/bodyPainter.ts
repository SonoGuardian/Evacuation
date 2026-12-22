import type { UnitKindDef } from '../../data/units/unitKinds';

/** Colours of one procedural body (from a SoldierLook or a zombie variant). 0xRRGGBB. */
export interface BodyColors {
  skin: number;
  hair: number;
  uniform: number;
  accent: number;
  /** Weapon / boots / dark gear. */
  gear: number;
}

export type Headgear = 'none' | 'cap' | 'helmet' | 'beanie' | 'bandana';
/** Role gear drawn on top: Assault plate carrier, Marksman long scoped rifle, Medic backpack with cross. */
export type RoleGear = 'vest' | 'scope' | 'pack' | null;
export type WeaponShape = 'rifle' | 'dmr' | 'pdw' | null;

export type SoldierPose = 'idle' | 'aim' | 'reload' | 'channel' | 'dead';
export type ZombiePose = 'idle' | 'reach' | 'sleep' | 'dead';

export interface SoldierBody {
  colors: BodyColors;
  headgear: Headgear;
  hairStyle?: number;
  gear: RoleGear;
  weapon: WeaponShape;
  pose: SoldierPose;
}

export interface ZombieBody {
  colors: BodyColors;
  torn: boolean;
  pose: ZombiePose;
}

const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const shade = (c: number, k: number) => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

function ellipse(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineWidth = w;
  c.lineCap = 'round';
  c.strokeStyle = color;
  c.stroke();
}

const WEAPON_LEN: Record<Exclude<WeaponShape, null>, number> = { rifle: 0.46, dmr: 0.56, pdw: 0.3 };

/**
 * Overhead soldier facing east, in tile units around (0, 0). The canvas transform sets the scale.
 * Shapes, not only colours, tell poses apart: aiming = weapon straight ahead, reload = weapon tilted
 * down, channel = weapon on the back and hands forward, dead = lying flat.
 */
export function paintSoldier(c: CanvasRenderingContext2D, b: SoldierBody, k: UnitKindDef): void {
  const col = b.colors;
  if (b.pose === 'dead') {
    ellipse(c, 0, 0, 0.36, 0.17, css(shade(col.uniform, 0.7)));
    ellipse(c, 0.3, 0.02, 0.11, 0.11, css(shade(col.skin, 0.75)));
    if (b.weapon) line(c, -0.25, 0.26, 0.2, 0.3, 0.05, css(col.gear));
    return;
  }
  const sh = 0.3 * k.shoulders;
  const wl = b.weapon ? WEAPON_LEN[b.weapon] : 0;
  if (b.gear === 'pack' || b.pose === 'channel') {
    ellipse(c, -0.17, 0, 0.12, 0.17, css(shade(col.accent, 0.8)));
    if (b.gear === 'pack') {
      line(c, -0.24, 0, -0.1, 0, 0.04, css(0xe8e2d4));
      line(c, -0.17, -0.07, -0.17, 0.07, 0.04, css(0xe8e2d4));
    }
  }
  if (b.pose === 'channel' && b.weapon) line(c, -0.2, -0.22, -0.1, 0.24, 0.05, css(col.gear));
  ellipse(c, 0, 0, 0.17, sh, css(col.uniform));
  if (b.gear === 'vest') {
    c.fillStyle = css(col.accent);
    c.fillRect(-0.09, -sh * 0.62, 0.2, sh * 1.24);
  } else {
    ellipse(c, 0.02, -sh * 0.62, 0.06, 0.05, css(col.accent));
  }
  const hand = css(col.skin);
  if (b.pose === 'aim' && b.weapon) {
    line(c, 0.04, 0.1, 0.04 + wl, 0.04, 0.06, css(col.gear));
    if (b.gear === 'scope') ellipse(c, 0.2, 0.06, 0.05, 0.025, css(shade(col.gear, 1.6)));
    ellipse(c, 0.12, 0.14, 0.045, 0.045, hand);
    ellipse(c, 0.28, 0.06, 0.045, 0.045, hand);
  } else if (b.pose === 'reload' && b.weapon) {
    line(c, 0.02, 0.16, 0.02 + wl * 0.7, 0.3, 0.06, css(col.gear));
    ellipse(c, 0.12, 0.2, 0.045, 0.045, hand);
    ellipse(c, 0.08, 0.02, 0.045, 0.045, hand);
  } else if (b.pose === 'channel') {
    ellipse(c, 0.24, -0.08, 0.045, 0.045, hand);
    ellipse(c, 0.24, 0.08, 0.045, 0.045, hand);
  } else if (b.weapon) {
    line(c, -0.04, 0.2, -0.04 + wl * 0.85, 0.1, 0.06, css(col.gear));
    if (b.gear === 'scope') ellipse(c, 0.12, 0.15, 0.05, 0.025, css(shade(col.gear, 1.6)));
    ellipse(c, 0.06, 0.17, 0.045, 0.045, hand);
  }
  paintHead(c, b.headgear, col, b.hairStyle ?? 0);
}

function paintHead(c: CanvasRenderingContext2D, hg: Headgear, col: BodyColors, style: number): void {
  if (style === 2 && hg !== 'helmet') ellipse(c, -0.1, 0, 0.1, 0.09, css(col.hair)); // longer hair at the back
  if (style === 3 && hg !== 'helmet') ellipse(c, -0.15, 0, 0.045, 0.045, css(col.hair)); // ponytail
  ellipse(c, 0.03, 0, 0.115, 0.115, css(col.skin));
  if (hg === 'helmet') {
    ellipse(c, 0.0, 0, 0.14, 0.14, css(shade(col.uniform, 0.85)));
    ellipse(c, -0.02, 0, 0.1, 0.1, css(shade(col.uniform, 1.05)));
  } else if (hg === 'cap') {
    ellipse(c, -0.01, 0, 0.12, 0.12, css(shade(col.accent, 0.7)));
    ellipse(c, 0.12, 0, 0.05, 0.09, css(shade(col.accent, 0.55)));
  } else if (hg === 'beanie') {
    ellipse(c, -0.02, 0, 0.122, 0.122, css(shade(col.uniform, 0.6)));
  } else if (hg === 'bandana') {
    ellipse(c, -0.02, 0, 0.115, 0.115, css(col.hair));
    line(c, -0.02, -0.11, -0.02, 0.11, 0.05, css(col.accent));
  } else {
    ellipse(c, -0.025, 0, style === 1 ? 0.095 : 0.11, style === 1 ? 0.095 : 0.11, css(col.hair));
  }
}

/**
 * Overhead zombie facing east. Arms reaching forward (`reach`) read as "coming at you"; sleeping is a
 * curled oval; the kind's posture (lean, shoulders, reach) separates Walker, Runner and Brute by shape.
 */
export function paintZombie(c: CanvasRenderingContext2D, b: ZombieBody, k: UnitKindDef): void {
  const col = b.colors;
  if (b.pose === 'dead' || b.pose === 'sleep') {
    const dim = b.pose === 'dead' ? 0.65 : 0.8;
    ellipse(c, 0, 0, 0.34, 0.19, css(shade(col.uniform, dim)));
    ellipse(c, b.pose === 'dead' ? 0.3 : 0.18, b.pose === 'dead' ? 0.04 : -0.08, 0.11, 0.11, css(shade(col.skin, dim)));
    if (b.pose === 'sleep') line(c, -0.1, 0.12, 0.16, 0.12, 0.05, css(shade(col.skin, 0.7)));
    return;
  }
  const sh = 0.29 * k.shoulders;
  const lean = k.lean;
  const arm = css(shade(col.skin, 0.9));
  const reach = b.pose === 'reach' ? k.reach : k.reach * 0.35;
  if (reach > 0) {
    line(c, lean, -sh * 0.8, lean + 0.12 + reach, -sh * 0.55, 0.07, arm);
    line(c, lean, sh * 0.8, lean + 0.12 + reach * 0.9, sh * 0.6, 0.07, arm);
  } else {
    line(c, lean, -sh * 0.85, lean + 0.05, -sh * 1.05, 0.07, arm);
    line(c, lean, sh * 0.85, lean + 0.05, sh * 1.05, 0.07, arm);
  }
  ellipse(c, lean, 0, 0.17, sh, css(col.uniform));
  // Outfit detail (badge, cross, hi-vis stripe): a small accent mark on the chest.
  ellipse(c, lean + 0.04, -sh * 0.5, 0.045, 0.045, css(col.accent));
  if (b.torn) {
    c.fillStyle = css(shade(col.skin, 0.75));
    c.fillRect(lean - 0.08, sh * 0.15, 0.1, sh * 0.5);
    c.fillRect(lean - 0.02, -sh * 0.7, 0.07, sh * 0.35);
  }
  ellipse(c, lean + 0.05 + lean, 0, 0.115, 0.115, css(col.skin));
  ellipse(c, lean + 0.0, 0, 0.075, 0.09, css(col.hair));
}

/** Thin outline around everything drawn on `src` (TASK 10c): copies the silhouette around it in `color`. */
export function outlineCanvas(src: HTMLCanvasElement, color: number, width: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const tint = document.createElement('canvas');
  tint.width = src.width;
  tint.height = src.height;
  const t = tint.getContext('2d');
  const o = out.getContext('2d');
  if (!t || !o) return src;
  t.drawImage(src, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = css(color);
  t.fillRect(0, 0, tint.width, tint.height);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    o.drawImage(tint, Math.cos(a) * width, Math.sin(a) * width);
  }
  o.drawImage(src, 0, 0);
  return out;
}
