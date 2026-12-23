import { FLOOR_Y, ROOM_IDLE, SHELTER_GEOM } from '../../data/shelterRooms';
import type { ShelterView } from '../../ui/base/shelterView';
import { unit } from '../art/hash';

/**
 * Pure helpers behind the shelter's ambient life (TASK 14d): when to animate, where figures stand,
 * how many particles each room gets (capped), lamp flicker. Cosmetic only; seeded, never Math.random.
 */
export const MAX_PARTICLES = 40;

/** Animations run only with the Shelter animations setting on and reduced motion off. */
export function shouldAnimate(s: { shelterAnimations: boolean; reduceMotion: boolean }): boolean {
  return s.shelterAnimations && !s.reduceMotion;
}

/** Particle budget per cell (dust / steam / sparks), never more than MAX_PARTICLES in total. */
export function particleBudget(view: ShelterView): Map<string, number> {
  const want: [string, number][] = [];
  for (const c of view.cells) {
    if (!c.moduleId) continue;
    const idle = ROOM_IDLE[c.moduleId];
    let n = 0;
    if (idle.includes('dust')) n += 4;
    if (idle.includes('steam') && (c.level ?? 0) >= 3) n += 4;
    if (idle.includes('sparks') && c.working) n += 5;
    if (n) want.push([c.cellId, n]);
  }
  const total = want.reduce((a, [, n]) => a + n, 0);
  const k = total > MAX_PARTICLES ? MAX_PARTICLES / total : 1;
  const out = new Map<string, number>();
  let used = 0;
  for (const [id, n] of want) {
    const m = Math.min(Math.floor(n * k), MAX_PARTICLES - used);
    out.set(id, m);
    used += m;
  }
  return out;
}

/** Figure x inside its cell (cell space) at time `t` seconds: walkers pace, others stand at their spot. */
export function figureX(activity: string, id: number, t: number, animate: boolean): number {
  const W = SHELTER_GEOM.cellW;
  const home = { bunk: 0.3, bench: 0.42, rest: 0.6, map: 0.5, crates: 0.72, walk: 0.5 }[activity] ?? 0.5;
  if (activity !== 'walk' || !animate) return W * home + (id % 3) * 6;
  const speed = 0.08 + unit(id, 1, 77) * 0.06;
  const phase = (t * speed + unit(id, 2, 77)) % 2;
  const p = phase < 1 ? phase : 2 - phase;
  return 16 + p * (W - 32);
}

/** Figure feet height (cell space): on the floor, lying on a bunk or a cot. */
export function figureY(activity: string): number {
  return activity === 'bunk' ? FLOOR_Y - 14 : activity === 'rest' ? FLOOR_Y - 12 : FLOOR_Y;
}

/** Lamp brightness 0.75..1 at time t (seconds); constant 1 without animation. */
export function flicker(cellSeed: number, t: number, animate: boolean): number {
  if (!animate) return 1;
  const slot = Math.floor(t * 8);
  return unit(cellSeed, slot, 991) > 0.93 ? 0.75 : 1;
}
