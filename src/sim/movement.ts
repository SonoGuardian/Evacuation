import { tileCenter } from './types';
import type { Mover } from './unit';

/** Absorbs float drift so a unit lands exactly on the tile center instead of a hair short. */
const ARRIVE_EPSILON = 1e-6;

/** Advance one unit along its path by `dt` seconds. Overshoot carries into the next path node. */
export function stepMovement(unit: Mover, dt: number, speed: number = unit.moveSpeed): void {
  let budget = speed * dt;
  while (budget > 0 && unit.path.length > 0) {
    const target = tileCenter(unit.path[0]);
    const dx = target.x - unit.pos.x;
    const dy = target.y - unit.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= budget + ARRIVE_EPSILON) {
      unit.pos = target;
      unit.path.shift();
      budget = Math.max(0, budget - dist);
    } else {
      unit.pos = { x: unit.pos.x + (dx / dist) * budget, y: unit.pos.y + (dy / dist) * budget };
      budget = 0;
    }
  }
  if (unit.path.length === 0) unit.moveTarget = null;
}
