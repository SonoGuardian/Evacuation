import { NOISE, getGait } from '../data/noise';
import { tickDown } from './combat';
import { stepMovement } from './movement';
import { emitNoise } from './noise';
import { squadEncumbrance } from './encumbrance';
import type { Unit } from './unit';
import type { World } from './world';

/** Current walking speed: base speed x gait x per-order formation factor. */
export function unitSpeed(unit: Unit): number {
  return unit.moveSpeed * getGait(unit.gait).speedFactor * unit.orderSpeedFactor;
}

/**
 * Move a soldier one tick. A moving soldier makes a footstep sound every
 * NOISE.stepNoiseIntervalSeconds (radius depends on gait); a standing one is silent.
 */
export function stepSoldierMovement(world: World, unit: Unit, dt: number): void {
  if (unit.path.length === 0) {
    unit.stepTimer = 0;
    unit.orderSpeedFactor = 1;
    return;
  }
  unit.stepTimer = tickDown(unit.stepTimer, dt);
  // Squad-wide carry weight (TASK 13c): 1/1 outside shelter runs.
  const enc = squadEncumbrance(world);
  if (unit.stepTimer === 0) {
    emitNoise(world, unit.pos, getGait(unit.gait).stepNoiseRadius * unit.stats.stepNoiseMul * enc.noise, 'step');
    unit.stepTimer = NOISE.stepNoiseIntervalSeconds;
  }
  stepMovement(unit, dt, unitSpeed(unit) * enc.speed);
  if (unit.path.length === 0) unit.orderSpeedFactor = 1;
}
