import { EXPLORE, HINTS } from '../data/objectives';
import { pushEvent } from './events';
import { isWalkable } from './map';
import { hintCenter } from './objective';
import { type Vec2, tileCenter } from './types';
import { visibleTiles } from './visibility';
import type { World } from './world';

/** An area marked as explored by intel; the renderer adds it to its fog memory. */
export interface RevealArea {
  tick: number;
  x: number;
  y: number;
  radius: number;
}

/**
 * Sim-side exploration (TASK 8d): tiles the squad has ever seen, sampled every EXPLORE.sampleTicks
 * (deterministic, for the report). Render keeps its own per-frame fog memory.
 */
export function stepExplore(world: World): void {
  if (world.tick % EXPLORE.sampleTicks !== 0) return;
  const seen = visibleTiles(world);
  for (let i = 0; i < seen.length; i++) markExplored(world, i, seen[i] === 1);
}

function markExplored(world: World, i: number, seen: boolean): void {
  if (!seen || world.explored[i]) return;
  world.explored[i] = 1;
  const x = i % world.map.width;
  const y = Math.floor(i / world.map.width);
  if (isWalkable(world.map, x, y)) world.exploredCount++;
}

/** Explored share of walkable tiles, 0..1. */
export function exploredShare(world: World): number {
  let walkable = 0;
  for (let y = 0; y < world.map.height; y++) for (let x = 0; x < world.map.width; x++) if (isWalkable(world.map, x, y)) walkable++;
  return walkable > 0 ? world.exploredCount / walkable : 0;
}

/**
 * Intel found: reveal `intelRevealRadius` around the first active hint (items first, then the reach
 * zone) and tighten that hint. With no hint left, the area around the extraction zone is revealed.
 */
export function applyIntel(world: World, finderId: number): void {
  const o = world.objective;
  const item = o.items.find((i) => i.carriedBy === null && i.hint);
  let centre: Vec2 | null = null;
  if (item?.hint) {
    centre = hintCenter(item.pos, item.hint);
    tighten(item.hint);
  } else if (o.zone && o.zoneHint) {
    centre = hintCenter(tileCenter(o.zone), o.zoneHint);
    tighten(o.zoneHint);
  } else if (o.zone) {
    centre = tileCenter(o.zone);
  }
  if (!centre) return;
  revealArea(world, centre, HINTS.intelRevealRadius);
  pushEvent(world, 'IntelFound', { unitId: finderId });
}

function tighten(h: { offset: Vec2; radius: number }): void {
  h.radius *= HINTS.intelTighten;
  h.offset = { x: h.offset.x * HINTS.intelTighten, y: h.offset.y * HINTS.intelTighten };
}

export function revealArea(world: World, c: Vec2, radius: number): void {
  const { map } = world;
  for (let y = Math.max(0, Math.floor(c.y - radius)); y <= Math.min(map.height - 1, Math.ceil(c.y + radius)); y++) {
    for (let x = Math.max(0, Math.floor(c.x - radius)); x <= Math.min(map.width - 1, Math.ceil(c.x + radius)); x++) {
      if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= radius) markExplored(world, y * map.width + x, true);
    }
  }
  world.reveals.push({ tick: world.tick, x: c.x, y: c.y, radius });
}
