import type { Vec2 } from '../sim/types';
import { type Combatant, isAlive } from '../sim/unit';

/** Closest living combatant within `radius` tiles of point `p` (tile units), or null. */
export function unitAt<T extends Combatant>(units: readonly T[], p: Vec2, radius: number): T | null {
  let best: T | null = null;
  let bestD = radius * radius;
  for (const u of units) {
    if (!isAlive(u)) continue;
    const d = (u.pos.x - p.x) ** 2 + (u.pos.y - p.y) ** 2;
    if (d <= bestD) {
      best = u;
      bestD = d;
    }
  }
  return best;
}

/** Living combatants whose centers lie inside the rectangle spanned by a and b (tile units). */
export function unitsInRect<T extends Combatant>(units: readonly T[], a: Vec2, b: Vec2): T[] {
  const x1 = Math.min(a.x, b.x);
  const x2 = Math.max(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const y2 = Math.max(a.y, b.y);
  return units.filter((u) => isAlive(u) && u.pos.x >= x1 && u.pos.x <= x2 && u.pos.y >= y1 && u.pos.y <= y2);
}
