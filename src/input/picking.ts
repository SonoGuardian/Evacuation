import type { Vec2 } from '../sim/types';
import type { Unit } from '../sim/unit';

/** Closest living unit within `radius` tiles of point `p` (tile units), or null. */
export function unitAt(units: readonly Unit[], p: Vec2, radius: number): Unit | null {
  let best: Unit | null = null;
  let bestD = radius * radius;
  for (const u of units) {
    if (u.hp <= 0) continue;
    const d = (u.pos.x - p.x) ** 2 + (u.pos.y - p.y) ** 2;
    if (d <= bestD) {
      best = u;
      bestD = d;
    }
  }
  return best;
}

/** Living units whose centers lie inside the rectangle spanned by a and b (tile units). */
export function unitsInRect(units: readonly Unit[], a: Vec2, b: Vec2): Unit[] {
  const x1 = Math.min(a.x, b.x);
  const x2 = Math.max(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const y2 = Math.max(a.y, b.y);
  return units.filter((u) => u.hp > 0 && u.pos.x >= x1 && u.pos.x <= x2 && u.pos.y >= y1 && u.pos.y <= y2);
}
