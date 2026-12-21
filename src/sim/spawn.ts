import type { MissionConfig } from '../data/missions';
import { getZombieDef } from '../data/zombies';
import { isWalkable } from './map';
import { tileCenter } from './types';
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
      world.zombies.push({
        id: world.nextId++,
        type: def.id,
        hp: def.maxHp,
        maxHp: def.maxHp,
        diedAt: null,
        moveSpeed: def.moveSpeed,
        pos: tileCenter(tile),
        path: [],
        moveTarget: null,
        targetId: null,
        attackCooldown: 0,
        repathIn: 0,
      });
    }
  }
}
