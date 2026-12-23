import { ENCUMBRANCE, type LoadLevel } from '../data/load';
import { loadFraction } from './load';
import type { World } from './world';

/** Speed and footstep-noise multipliers for a load fraction (TASK 13c), linear between the points. */
export function encumbranceFactors(fraction: number): { speed: number; noise: number } {
  const pts = ENCUMBRANCE.points;
  if (fraction <= pts[0].fraction) return { speed: pts[0].speed, noise: pts[0].noise };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (fraction <= b.fraction) {
      const t = (fraction - a.fraction) / (b.fraction - a.fraction);
      return { speed: a.speed + (b.speed - a.speed) * t, noise: a.noise + (b.noise - a.noise) * t };
    }
  }
  const last = pts[pts.length - 1];
  return { speed: last.speed, noise: last.noise };
}

export function loadLevel(fraction: number): LoadLevel {
  for (const l of ENCUMBRANCE.levels) if (fraction <= l.upTo + 1e-9) return l.level;
  return 'overloaded';
}

/** Squad-wide factors this tick; 1/1 when the mission doesn't track weight. */
export function squadEncumbrance(world: World): { speed: number; noise: number } {
  if (!world.carryWeight) return { speed: 1, noise: 1 };
  return encumbranceFactors(loadFraction(world));
}
