import { addTimeline } from './report';
import { isWalkable } from './map';
import type { ObjectiveState } from './objective';
import { livingInZone } from './objective';
import { findPath } from './pathfinding';
import { addZombie } from './spawn';
import { type TilePos, tileCenter } from './types';
import { squadSees } from './visibility';
import type { World } from './world';

const EPS = 1e-9;

/**
 * Hold the evacuation point: the countdown runs only while at least one living soldier is in the
 * zone; it never resets. Waves spawn on schedule (mission time), whatever the countdown does.
 */
export function stepHold(world: World, o: ObjectiveState, dt: number): void {
  const hold = o.hold;
  if (!hold || !o.zone) return;
  const time = (world.tick + 1) * dt;
  while (hold.nextWave < hold.waves.length && time >= hold.waves[hold.nextWave].atSecond - EPS) {
    spawnWave(world, o.zone, hold.waves[hold.nextWave].spawns, hold.waveMinDistance);
    hold.nextWave++;
  }
  if (livingInZone(world) > 0) {
    o.holdTimer += dt;
    if (o.holdTimer >= o.holdSeconds - EPS) o.complete = true;
  }
}

/** Is the countdown stalled (nobody alive in the zone)? For the HUD warning. */
export function holdStalled(world: World): boolean {
  return world.objective.type === 'hold' && !world.objective.complete && livingInZone(world) === 0;
}

/**
 * Spawn a wave on walkable map-edge tiles at least `minDistance` from the zone and out of the
 * squad's sight (any walkable edge tile if none qualify). Zombies start investigating the zone,
 * so the existing noise/path code walks them in. Uses the world RNG: deterministic.
 */
export function spawnWave(
  world: World,
  zone: TilePos,
  spawns: readonly { type: 'walker' | 'runner'; count: number }[],
  minDistance: number,
): void {
  const { map } = world;
  const edge: TilePos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const onEdge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
      if (onEdge && isWalkable(map, x, y)) edge.push({ x, y });
    }
  }
  const good = edge.filter(
    (t) => Math.hypot(t.x - zone.x, t.y - zone.y) >= minDistance && !squadSees(world, tileCenter(t)),
  );
  const pool = good.length > 0 ? good : edge;
  addTimeline(world, { kind: 'WaveSpawned', value: spawns.reduce((n, g) => n + g.count, 0) });
  for (const group of spawns) {
    for (let i = 0; i < group.count && pool.length > 0; i++) {
      const tile = pool.length > 1 ? pool.splice(world.rng.int(0, pool.length - 1), 1)[0] : pool[0];
      const z = addZombie(world, group.type, tile);
      if (!z) continue;
      const path = findPath(map, tile, zone);
      if (!path) continue;
      z.investigate = { ...zone };
      z.path = path;
      z.moveTarget = { ...zone };
    }
  }
}
