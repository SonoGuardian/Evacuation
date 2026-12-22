import type { WeaponId } from '../../data/weapons';
import type { ClipName } from '../../data/units/anim';
import type { SoldierPose, ZombiePose } from './bodyPainter';

/** Procedural pose for a clip (TASK 10c): one painted body per pose, motion comes from the sprite. */
export function soldierPose(clip: ClipName): SoldierPose {
  switch (clip) {
    case 'idle_aim':
    case 'walk_aim':
    case 'shoot':
      return 'aim';
    case 'reload':
      return 'reload';
    case 'channel':
      return 'channel';
    case 'death':
    case 'dead':
      return 'dead';
    default:
      return 'idle';
  }
}

export function zombiePose(clip: ClipName): ZombiePose {
  switch (clip) {
    case 'sleep':
      return 'sleep';
    case 'shamble':
    case 'run':
    case 'attack':
      return 'reach';
    case 'death':
    case 'dead':
      return 'dead';
    default:
      return 'idle';
  }
}

/** Weapon tip in the aiming pose, tiles from the body centre facing east (TASK 10d: flash/tracer origin). */
export const MUZZLE: Record<WeaponId, { along: number; side: number }> = {
  rifle: { along: 0.5, side: 0.04 },
  dmr: { along: 0.6, side: 0.04 },
  pdw: { along: 0.34, side: 0.04 },
};

/** Muzzle offset in tiles for a shot along `angle` (radians). */
export function muzzleOffset(weapon: WeaponId, angle: number): { dx: number; dy: number } {
  const m = MUZZLE[weapon];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { dx: c * m.along - s * m.side, dy: s * m.along + c * m.side };
}
