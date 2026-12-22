import type Phaser from 'phaser';
import { LOD, MARKER_COLORS } from '../data/visuals';
import { markerStyle } from './displayPrefs';

type Pt = { x: number; y: number };

/** World-size multiplier for markers: 1 when zoomed in, growing as the view zooms out, up to a cap. */
export function markerScale(cssZoom: number): number {
  return Math.min(LOD.markerScaleCap, Math.max(1, 1 / Math.max(cssZoom, 1e-3)));
}

/**
 * Draws the marker language (TASK 9e) into a Graphics: every stroke gets a dark outline under it and
 * the colour on top, with line widths in screen pixels so they stay crisp at any zoom. Pure drawing
 * helpers; which marker means what is in src/data/visuals.ts (MARKERS) and docs/art-style.md.
 */
export class MarkerPen {
  /** World px per screen px. */
  px = 1;
  /** Marker size multiplier (markerScale; larger in high contrast). */
  k = 1;
  /** Extra width of the dark outline under each stroke, screen px. */
  outline = 2;

  constructor(readonly g: Phaser.GameObjects.Graphics) {}

  setZoom(cssZoom: number): this {
    this.px = 1 / Math.max(cssZoom, 1e-3);
    const style = markerStyle();
    this.k = markerScale(cssZoom) * style.scale;
    this.outline = style.outline;
    return this;
  }

  /** Polyline with a dark outline; `dash` in screen px (0 = solid). */
  line(pts: readonly Pt[], color: number, width = 2, alpha = 1, dash = 0): void {
    for (const [w, c, a] of [[width + this.outline, MARKER_COLORS.dark, 0.75 * alpha], [width, color, alpha]] as const) {
      this.g.lineStyle(w * this.px, c, a);
      if (dash > 0) this.dashed(pts, dash * this.px);
      else {
        this.g.beginPath();
        this.g.moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1)) this.g.lineTo(p.x, p.y);
        this.g.strokePath();
      }
    }
  }

  private dashed(pts: readonly Pt[], dash: number): void {
    let on = true;
    let left = dash;
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let seg = Math.hypot(b.x - a.x, b.y - a.y);
      while (seg > 1e-6) {
        const step = Math.min(left, seg);
        const t = step / seg;
        const n = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        if (on) this.g.lineBetween(a.x, a.y, n.x, n.y);
        a = n;
        seg -= step;
        left -= step;
        if (left <= 1e-6) {
          on = !on;
          left = dash;
        }
      }
    }
  }

  /** Chevron (a "V") pointing down onto (x, y): order destinations. */
  chevron(x: number, y: number, color: number, alpha = 1, dashed = false): void {
    const s = 7 * this.k;
    const pts = [{ x: x - s, y: y - s * 1.3 }, { x, y: y - s * 0.2 }, { x: x + s, y: y - s * 1.3 }];
    this.line(pts, color, 2.5, alpha, dashed ? 3 : 0);
    this.g.fillStyle(color, alpha * 0.9).fillCircle(x, y, 1.6 * this.px * Math.min(this.k, 1.3));
  }

  /** Arrowhead chevron pointing along `angle` (edge arrows, reinforcement direction). */
  pointer(x: number, y: number, angle: number, size: number, color: number, alpha = 1): void {
    const at = (r: number, da: number) => ({ x: x + Math.cos(angle + da) * r, y: y + Math.sin(angle + da) * r });
    const tip = at(size, 0);
    const l = at(size * 0.9, 2.4);
    const r = at(size * 0.9, -2.4);
    const notch = at(size * 0.15, Math.PI);
    this.g.fillStyle(MARKER_COLORS.dark, 0.7 * alpha).fillCircle(x, y, size * 1.08);
    this.g.fillStyle(color, alpha).fillTriangle(tip.x, tip.y, l.x, l.y, notch.x, notch.y);
    this.g.fillStyle(color, alpha).fillTriangle(tip.x, tip.y, r.x, r.y, notch.x, notch.y);
  }

  /** Crosshair bracket around a target: corner brackets plus a small centre cross (focus fire). */
  bracket(x: number, y: number, half: number, color: number, alpha = 1): void {
    const k = half * 0.38;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = x + sx * half;
      const cy = y + sy * half;
      this.line([{ x: cx - sx * k, y: cy }, { x: cx, y: cy }, { x: cx, y: cy - sy * k }], color, 2, alpha);
    }
    const c = 3 * this.px * this.k;
    this.line([{ x: x - c, y }, { x: x + c, y }], color, 1.5, alpha);
    this.line([{ x, y: y - c }, { x, y: y + c }], color, 1.5, alpha);
  }

  /** Circle outline, solid or dashed (`dash` = number of dash pairs). */
  ring(x: number, y: number, r: number, color: number, width = 2, alpha = 1, dashes = 0): void {
    for (const [w, c, a] of [[width + this.outline, MARKER_COLORS.dark, 0.6 * alpha], [width, color, alpha]] as const) {
      this.g.lineStyle(w * this.px, c, a);
      if (dashes <= 0) {
        this.g.strokeCircle(x, y, r);
        continue;
      }
      for (let i = 0; i < dashes; i++) {
        const a0 = (i / dashes) * Math.PI * 2;
        this.g.beginPath();
        this.g.arc(x, y, r, a0, a0 + Math.PI / dashes);
        this.g.strokePath();
      }
    }
  }

  /** Hatched disc (extraction zone): diagonal lines clipped to the circle. */
  hatch(x: number, y: number, r: number, color: number, alpha: number, spacing: number): void {
    this.g.lineStyle(1.5 * this.px, color, alpha);
    for (let d = -r * 2; d <= r * 2; d += spacing) {
      // Line x - y = d through the centre frame, clipped to the circle.
      const c = d / Math.SQRT2;
      if (Math.abs(c) >= r) continue;
      const h = Math.sqrt(r * r - c * c);
      const ux = Math.SQRT1_2;
      const ox = x + c * ux;
      const oy = y - c * ux;
      this.g.lineBetween(ox - h * ux, oy - h * ux, ox + h * ux, oy + h * ux);
    }
  }

  /** Progress arc around a point. */
  arc(x: number, y: number, r: number, frac: number, color: number): void {
    this.g.lineStyle(4 * this.px, MARKER_COLORS.dark, 0.6).beginPath();
    this.g.arc(x, y, r, -Math.PI / 2, Math.PI * 1.5).strokePath();
    this.g.lineStyle(2.5 * this.px, color, 0.95).beginPath();
    this.g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac)).strokePath();
  }
}
