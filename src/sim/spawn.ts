import type { MissionConfig } from '../data/missions';
import { POPULATION } from '../data/population';
import type { IdleMode, ZombieTypeId } from '../data/zombies';
import { getZombieDef } from '../data/zombies';
import { getBlueprint } from '../data/buildings';
import { STREET, isWalkable, nearestWalkableTiles } from './map';
import { makePatrol } from './patrol';
import type { Rng } from './rng';
import { type TilePos, tileCenter } from './types';
import type { Zombie } from './unit';
import type { World } from './world';

interface Wish {
  type: ZombieTypeId;
  tile: TilePos;
  idle: IdleMode;
}

/**
 * Place the mission's zombies by place (TASK 8e). The total per type is rolled from the mission band
 * (density x map size x tier). Walkers fill building slots first (blueprint `populations`: `sleeper`
 * slots sleep, `zombie` slots stand), then the rest go outdoors, weighted by street class; outdoor
 * zombies on streets patrol (up to the wanderer cap), the others sleep. Never closer to the squad
 * spawn than `minSpawnDistance`.
 */
export function spawnZombies(world: World, mission: MissionConfig): void {
  const { map, rng } = world;
  const far = (t: TilePos) => Math.hypot(t.x - map.spawn.x, t.y - map.spawn.y) >= mission.minSpawnDistance;
  const used = new Set<number>();
  const free = (t: TilePos) => far(t) && isWalkable(map, t.x, t.y) && !used.has(t.y * map.width + t.x);
  const totals = new Map<ZombieTypeId, number>();
  for (const g of mission.zombies) totals.set(g.type, (totals.get(g.type) ?? 0) + rng.int(g.count[0], g.count[1]));

  const wishes: Wish[] = [];
  const indoorLeft = new Map([...totals].map(([type, n]) => [type, Math.round(n * POPULATION.maxIndoorShare)]));
  for (const w of buildingWishes(world, rng)) {
    const left = totals.get(w.type) ?? 0;
    const indoor = indoorLeft.get(w.type) ?? 0;
    if (left <= 0 || indoor <= 0 || !free(w.tile)) continue;
    totals.set(w.type, left - 1);
    indoorLeft.set(w.type, indoor - 1);
    used.add(w.tile.y * map.width + w.tile.x);
    wishes.push(w);
  }
  const outdoor = outdoorTiles(world, free);
  const wanderCap = Math.min(POPULATION.maxWanderers, Math.round((POPULATION.maxWanderersPer100 * map.width * map.height) / 100));
  let wanderers = 0;
  for (const [type, count] of totals) {
    for (let i = 0; i < count && outdoor.total > 0; i++) {
      const tile = pickWeighted(outdoor, rng);
      used.add(tile.y * map.width + tile.x);
      const onStreet = map.streetClass[tile.y * map.width + tile.x] !== STREET.None;
      const wander = onStreet && wanderers < wanderCap && rng.chance(POPULATION.wanderShare);
      if (wander) wanderers++;
      wishes.push({ type, tile, idle: wander ? 'wandering' : 'sleeping' });
    }
  }
  for (const w of wishes) {
    const z = addZombie(world, w.type, w.tile, w.idle);
    if (z && w.idle === 'wandering') {
      z.patrol = makePatrol(world, w.tile, rng);
      if (!z.patrol) z.idle = 'sleeping';
    }
  }
}

/** Building population slots, shuffled, with special buildings first (they carry their packs). */
function buildingWishes(world: World, rng: Rng): Wish[] {
  const { map } = world;
  const special: Wish[] = [];
  const rest: Wish[] = [];
  for (const b of map.buildings) {
    const bp = getBlueprint(b.type);
    if (!bp) continue;
    const slots = { zombie: [] as TilePos[], sleeper: [] as TilePos[] };
    for (const m of map.markers) if (m.buildingId === b.id && (m.kind === 'zombie' || m.kind === 'sleeper')) slots[m.kind].push({ x: m.x, y: m.y });
    const out = b.sizeClass === 'large' ? special : rest;
    for (const rule of bp.populations) {
      const pool = shuffle(slots[rule.slot], rng);
      const n = Math.min(pool.length, rng.int(rule.count[0], rule.count[1]));
      for (let i = 0; i < n; i++) out.push({ type: rule.zombie, tile: pool[i], idle: rule.slot === 'sleeper' ? 'sleeping' : 'standing' });
    }
  }
  return [...shuffle(special, rng), ...shuffle(rest, rng)];
}

interface WeightedTiles {
  tiles: TilePos[];
  weights: number[];
  total: number;
}

function outdoorTiles(world: World, free: (t: TilePos) => boolean): WeightedTiles {
  const { map } = world;
  const W = POPULATION.outdoorWeight;
  const out: WeightedTiles = { tiles: [], weights: [], total: 0 };
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const i = y * map.width + x;
      if (map.buildingId[i] >= 0 || !free({ x, y })) continue;
      const c = map.streetClass[i];
      const w = c === STREET.Main ? W.main : c === STREET.Alley ? W.alley : W.open;
      out.tiles.push({ x, y });
      out.weights.push(w);
      out.total += w;
    }
  }
  return out;
}

/** Weighted pick without replacement. */
function pickWeighted(p: WeightedTiles, rng: Rng): TilePos {
  let r = rng.next() * p.total;
  let k = 0;
  for (; k < p.tiles.length - 1; k++) {
    r -= p.weights[k];
    if (r < 0) break;
  }
  const tile = p.tiles[k];
  p.total -= p.weights[k];
  p.tiles.splice(k, 1);
  p.weights.splice(k, 1);
  return tile;
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 'street' outside buildings, else the building's type id (TASK 10a). */
function originAt(world: World, tile: TilePos): string {
  const b = world.map.buildingId[tile.y * world.map.width + tile.x];
  return b >= 0 ? (world.map.buildings[b]?.type ?? 'street') : 'street';
}

/**
 * Create a zombie of `type` on `tile` (or the nearest walkable tile). Returns it, or null if no room.
 * Zombies added during play (waves, dev) default to `standing`.
 */
export function addZombie(world: World, type: ZombieTypeId, tile: TilePos, idle: IdleMode = 'standing'): Zombie | null {
  const spot = nearestWalkableTiles(world.map, tile, 1)[0];
  if (!spot) return null;
  const def = getZombieDef(type);
  const zombie: Zombie = {
    id: world.nextId++,
    type,
    hp: def.maxHp,
    maxHp: def.maxHp,
    diedAt: null,
    moveSpeed: def.moveSpeed,
    pos: tileCenter(spot),
    path: [],
    moveTarget: null,
    targetId: null,
    attackCooldown: 0,
    repathIn: 0,
    investigate: null,
    lastAttackTick: null,
    spotted: false,
    idle,
    patrol: null,
    resumeIn: 0,
    facing: 0,
    lastHitTick: null,
    origin: originAt(world, spot),
  };
  world.zombies.push(zombie);
  return zombie;
}
