import type { MissionConfig } from '../data/missions';
import { type ZombieTypeId, getZombieDef } from '../data/zombies';
import { isWalkable, nearestWalkableTiles } from './map';
import { type TilePos, tileCenter } from './types';
import type { Zombie } from './unit';
import type { World } from './world';

/** Place the mission's zombies on random free walkable tiles far enough from the squad spawn. */
export function spawnZombies(world: World, mission: MissionConfig): void {
  const { map, rng } = world;
  const candidates: { x: number; y: number }[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const far = Math.hypot(x - map.spawn.x, y - map.spawn.y) >= mission.minSpawnDistance;
      if (far && isWalkable(map, x, y)) candidates.push({ x, y });
    }
  }
  for (const group of mission.zombies) {
    const def = getZombieDef(group.type);
    const count = rng.int(group.count[0], group.count[1]);
    for (let i = 0; i < count && candidates.length > 0; i++) {
      const tile = candidates.splice(rng.int(0, candidates.length - 1), 1)[0];
      addZombie(world, def.id, tile);
    }
  }
}

/** Create a zombie of `type` on `tile` (or the nearest walkable tile). Returns it, or null if no room. */
export function addZombie(world: World, type: ZombieTypeId, tile: TilePos): Zombie | null {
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
  };
  world.zombies.push(zombie);
  return zombie;
}
