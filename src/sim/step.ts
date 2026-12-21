import { stepUnitMovement } from './movement';
import type { World } from './world';

/** Advance the world by exactly one fixed tick. */
export function stepWorld(world: World, dt: number): void {
  for (const unit of world.units) {
    if (unit.hp > 0) stepUnitMovement(unit, dt);
  }
  world.tick++;
}
