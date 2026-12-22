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
