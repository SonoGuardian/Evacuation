import { ANIM } from '../../data/units/anim';
import { UNIT_ART } from '../../data/units/unitKinds';
import type { AnimPick } from './animator';

/**
 * Procedural motion layer (TASK 10): walk sway, recoil kick and death collapse, from the animation
 * pick only, so even a single static pose animates. Offsets in tiles. Pure.
 */
export function motionOffset(pick: AnimPick, facing: number): { dx: number; dy: number; scale: number; alpha: number } {
  const a = (facing * Math.PI) / 8;
  const fx = Math.cos(a);
  const fy = Math.sin(a);
  let along = 0;
  let side = 0;
  let scale = 1;
  let alpha = 1;
  switch (pick.wanted) {
    case 'walk':
    case 'walk_aim':
    case 'sneak':
    case 'shamble':
    case 'run': {
      const rate = pick.wanted === 'run' ? UNIT_ART.strideHz * 1.6 : pick.wanted === 'sneak' ? UNIT_ART.strideHz * 0.7 : UNIT_ART.strideHz;
      side = Math.sin(pick.t * rate * Math.PI * 2) * UNIT_ART.sway;
      scale = 1 + Math.abs(Math.sin(pick.t * rate * Math.PI * 2)) * 0.02;
      break;
    }
    case 'shoot':
      along = -UNIT_ART.recoil * Math.max(0, 1 - pick.t / ANIM.shotSeconds);
      break;
    case 'attack':
      along = UNIT_ART.recoil * 1.5 * Math.sin(Math.min(1, pick.t / ANIM.attackSeconds) * Math.PI);
      break;
    case 'death': {
      const k = Math.min(1, pick.t / ANIM.deathSeconds);
      scale = 1 - 0.08 * k;
      alpha = 1 - (1 - UNIT_ART.corpseAlpha) * k;
      break;
    }
    default:
      break;
  }
  return { dx: fx * along - fy * side, dy: fy * along + fx * side, scale, alpha };
}
