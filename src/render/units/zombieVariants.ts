import type { Zombie } from '../../sim/unit';
import { defaultZombieColors } from './appearance';
import type { BodyColors } from './bodyPainter';

export interface ZombieVariant {
  key: string;
  colors: BodyColors;
  torn: boolean;
  scale: number;
}

/** Zombie appearance variant (TASK 10e fills this in; 10d: the type default). */
export function zombieVariant(z: Zombie, _mapSeed: number): ZombieVariant {
  return { key: 'default', colors: defaultZombieColors(z), torn: false, scale: 1 };
}
