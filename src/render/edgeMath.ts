/** Edge-of-screen arrow math (no Phaser, tested in Node). Rects and points share one space. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface EdgeArrow {
  x: number;
  y: number;
  /** Direction toward the target, radians. */
  angle: number;
}

/** Where to put an arrow for `target` on the border of `view`, or null if the target is inside it. */
export function edgeArrow(view: Rect, target: { x: number; y: number }): EdgeArrow | null {
  if (view.x1 <= view.x0 || view.y1 <= view.y0) return null;
  if (target.x >= view.x0 && target.x <= view.x1 && target.y >= view.y0 && target.y <= view.y1) return null;
  const cx = (view.x0 + view.x1) / 2;
  const cy = (view.y0 + view.y1) / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  const hw = (view.x1 - view.x0) / 2;
  const hh = (view.y1 - view.y0) / 2;
  const k = Math.min(dx !== 0 ? hw / Math.abs(dx) : Infinity, dy !== 0 ? hh / Math.abs(dy) : Infinity);
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}
