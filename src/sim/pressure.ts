import { reportReinforcements } from './reportExplore';
import type { PressureConfig } from '../data/pressure';
import { PRESSURE } from '../data/pressure';
import { pushEvent } from './events';
import { TILE, isWalkable, nearestWalkableTiles } from './map';
import { findPath } from './pathfinding';
import { addZombie } from './spawn';
import { type TilePos, tileCenter, tileOf } from './types';
import { isAlive } from './unit';
import { squadSees } from './visibility';
import type { World } from './world';

/** Reinforcement timer state. `null` on the world when the mission has no pressure. */
export interface PressureState {
  cfg: PressureConfig;
  /** Sim seconds until the next group. */
  nextIn: number;
  /** Zombies spawned so far (capped by cfg.maxTotal). */
  spawned: number;
  groups: number;
  /** Zombies fewer in the first group (Watchpost L3). */
  firstSmaller?: number;
}

/**
 * Watchpost (TASK 13d): the first group comes `delaySec` later and, with `firstSmaller`, one zombie
 * smaller. Both 0 outside shelter runs.
 */
export function createPressure(cfg: PressureConfig | null, delaySec = 0, firstSmaller = 0): PressureState | null {
  return cfg ? { cfg, nextIn: cfg.startSeconds + delaySec, spawned: 0, groups: 0, firstSmaller } : null;
}

/** Seconds to the next group, or null when no more will come. */
export function nextReinforcementIn(p: PressureState | null): number | null {
  if (!p || p.spawned >= p.cfg.maxTotal) return null;
  return p.nextIn;
}

/** Advance the timer; spawn a group when it runs out. */
export function stepPressure(world: World, dt: number): void {
  const p = world.pressure;
  if (!p || world.outcome || p.spawned >= p.cfg.maxTotal) return;
  p.nextIn -= dt;
  if (p.nextIn > 0) return;
  p.nextIn += p.cfg.intervalSeconds;
  spawnGroup(world, p);
}

/** Dev: the next group arrives now and the timer restarts. */
export function sendReinforcementsNow(world: World): void {
  const p = world.pressure;
  if (!p || p.spawned >= p.cfg.maxTotal) return;
  p.nextIn = p.cfg.intervalSeconds;
  spawnGroup(world, p);
}

function spawnGroup(world: World, p: PressureState): void {
  const origin = pickEdgeTile(world);
  if (!origin) return; // nowhere hidden to come from: try again next interval
  const [min, max] = p.cfg.groupSize;
  const less = p.groups === 0 ? (p.firstSmaller ?? 0) : 0;
  const size = Math.max(1, Math.min(world.rng.int(min, max) - less, p.cfg.maxTotal - p.spawned));
  const runners = Math.floor(size * PRESSURE.runnerShare);
  const goal = loudestRecent(world) ?? randomStreetTile(world) ?? world.map.spawn;
  const tiles = nearestWalkableTiles(world.map, origin, size).filter((t) => !squadSees(world, tileCenter(t)));
  let added = 0;
  for (const [i, tile] of tiles.entries()) {
    const z = addZombie(world, i < runners ? 'runner' : 'walker', tile, 'standing');
    if (!z) continue;
    added++;
    const path = findPath(world.map, tileOf(z.pos), goal);
    if (path) {
      z.investigate = goal;
      z.path = path;
      z.moveTarget = goal;
    }
  }
  if (added === 0) return;
  p.spawned += added;
  p.groups++;
  reportReinforcements(world, added);
  pushEvent(world, 'Reinforcements');
}

/**
 * A walkable tile on the map edge (or up to `edgeDepth` in) that no soldier sees and that is at
 * least `minDistanceFromSquad` from every living soldier. Seeded pick among the candidates.
 */
export function pickEdgeTile(world: World): TilePos | null {
  const { map } = world;
  const alive = world.units.filter(isAlive);
  for (let depth = 0; depth < PRESSURE.edgeDepth; depth++) {
    const out: TilePos[] = [];
    for (let y = depth; y < map.height - depth; y++) {
      for (let x = depth; x < map.width - depth; x++) {
        const onRing = x === depth || y === depth || x === map.width - 1 - depth || y === map.height - 1 - depth;
        if (!onRing || !isWalkable(map, x, y) || map.buildingId[y * map.width + x] >= 0) continue;
        const c = tileCenter({ x, y });
        if (alive.some((u) => Math.hypot(u.pos.x - c.x, u.pos.y - c.y) < PRESSURE.minDistanceFromSquad)) continue;
        if (squadSees(world, c)) continue;
        out.push({ x, y });
      }
    }
    if (out.length > 0) return world.rng.pick(out);
  }
  return null;
}

/** Where the last gunshot of the mission was fired. */
function loudestRecent(world: World): TilePos | null {
  const shot = world.lastLoudNoise;
  return shot ? tileOf(shot) : null;
}

function randomStreetTile(world: World): TilePos | null {
  const { map } = world;
  const out: TilePos[] = [];
  for (let i = 0; i < map.tiles.length; i++) {
    if (map.streetClass[i] && map.tiles[i] === TILE.Floor) out.push({ x: i % map.width, y: Math.floor(i / map.width) });
  }
  return out.length > 0 ? world.rng.pick(out) : null;
}
