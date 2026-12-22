import { ANIM, CLIP_FALLBACK, type ClipName, ONE_SHOT_CLIPS } from '../../data/units/anim';
import type { Unit, Zombie } from '../../sim/unit';
import type { Vec2 } from '../../sim/types';

/** How a pack draws one clip: frame count, rate, looping. */
export interface ClipSpec {
  frames: number;
  fps?: number;
  loop?: boolean;
}

/** Facing modes a pack can have (TASK 10). */
export type Directions = 'rotate' | '4dir' | '8dir';

export interface AnimPick {
  /** The clip to draw (after fallbacks). */
  clip: ClipName;
  /** The clip the rules asked for (before fallbacks); the procedural layer animates from this. */
  wanted: ClipName;
  frame: number;
  /** Seconds into the wanted clip (sim time). */
  t: number;
  /** Sprite rotation in radians ('rotate' mode; 0 otherwise). */
  rotation: number;
  /** Direction row for 4dir/8dir packs (0 = east, clockwise). */
  dir: number;
  /** Hit flash is showing. */
  hit: boolean;
}

export interface AnimContext {
  tick: number;
  ticksPerSecond: number;
  /** Clips the pack has; anything missing falls back (CLIP_FALLBACK), the procedural layer covers the rest. */
  clips: Partial<Record<ClipName, ClipSpec>>;
  directions: Directions;
}

/** Deterministic per-unit phase offset in ticks, so crowds don't animate in lockstep. */
export function phaseOffset(id: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) % 997;
}

type Wanted = { clip: ClipName; since: number | null };

function moved(pos: Vec2, prev: Vec2 | undefined): boolean {
  return prev !== undefined && Math.hypot(pos.x - prev.x, pos.y - prev.y) > ANIM.moveEpsilon;
}

const within = (since: number | null, tick: number, seconds: number, tps: number) => since !== null && tick - since < Math.round(seconds * tps);

/** Which clip a soldier should show (rules only, no pack). */
export function soldierClip(u: Unit, prevPos: Vec2 | undefined, tick: number, tps: number): Wanted {
  if (u.diedAt !== null) return within(u.diedAt, tick, ANIM.deathSeconds, tps) ? { clip: 'death', since: u.diedAt } : { clip: 'dead', since: null };
  if (within(u.lastShotTick, tick, ANIM.shotSeconds, tps)) return { clip: 'shoot', since: u.lastShotTick };
  if (u.reloadLeft > 0) return { clip: 'reload', since: null };
  if ((u.heal && !u.heal.approaching) || (u.search && !moved(u.pos, prevPos))) return { clip: 'channel', since: null };
  const aiming = u.targetId !== null;
  if (moved(u.pos, prevPos)) return { clip: u.gait === 'sneak' ? 'sneak' : aiming ? 'walk_aim' : 'walk', since: null };
  return { clip: aiming ? 'idle_aim' : 'idle', since: null };
}

/** Which clip a zombie should show (rules only, no pack). */
export function zombieClip(z: Zombie, prevPos: Vec2 | undefined, tick: number, tps: number, runs: boolean): Wanted {
  if (z.diedAt !== null) return within(z.diedAt, tick, ANIM.deathSeconds, tps) ? { clip: 'death', since: z.diedAt } : { clip: 'dead', since: null };
  if (within(z.lastAttackTick, tick, ANIM.attackSeconds, tps)) return { clip: 'attack', since: z.lastAttackTick };
  if (moved(z.pos, prevPos)) return { clip: runs || z.targetId !== null ? 'run' : 'shamble', since: null };
  return { clip: z.idle === 'sleeping' ? 'sleep' : 'idle', since: null };
}

/** First clip in the fallback chain that the pack has, or the wanted one (procedural draws it). */
export function resolveClip(wanted: ClipName, clips: Partial<Record<ClipName, ClipSpec>>): ClipName {
  if (clips[wanted]) return wanted;
  for (const c of CLIP_FALLBACK[wanted]) if (clips[c]) return c;
  return wanted;
}

/** Direction row from facing (0..15): nearest of 4 or 8 directions. */
export function directionRow(facing: number, directions: Directions): number {
  if (directions === 'rotate') return 0;
  const n = directions === '4dir' ? 4 : 8;
  return Math.round((facing / 16) * n) % n;
}

/**
 * Pick the clip, frame and orientation for a unit from sim state only (TASK 10b). Frames advance with sim
 * ticks, so a paused sim shows the same frame forever and 2x speed animates twice as fast.
 */
export function pickClip(unit: Unit | Zombie, kind: 'soldier' | 'zombie', ctx: AnimContext, prevPos?: Vec2, runs = false): AnimPick {
  const tps = ctx.ticksPerSecond;
  const want = kind === 'soldier' ? soldierClip(unit as Unit, prevPos, ctx.tick, tps) : zombieClip(unit as Zombie, prevPos, ctx.tick, tps, runs);
  const clip = resolveClip(want.clip, ctx.clips);
  const spec = ctx.clips[clip];
  const ticks = want.since !== null ? ctx.tick - want.since : ctx.tick + phaseOffset(unit.id);
  const t = ticks / tps;
  let frame = 0;
  if (spec && spec.frames > 1) {
    const f = Math.floor(t * (spec.fps ?? ANIM.defaultFps));
    const loop = spec.loop ?? !ONE_SHOT_CLIPS.has(clip);
    frame = loop ? f % spec.frames : Math.min(spec.frames - 1, f);
  }
  if (clip === 'dead' && spec) frame = spec.frames - 1;
  return {
    clip,
    wanted: want.clip,
    frame,
    t,
    rotation: ctx.directions === 'rotate' ? (unit.facing * Math.PI) / 8 : 0,
    dir: directionRow(unit.facing, ctx.directions),
    hit: unit.diedAt === null && within(unit.lastHitTick, ctx.tick, ANIM.hitSeconds, tps),
  };
}
