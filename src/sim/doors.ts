import { reportBuildingEntered } from './reportExplore';
import { NOISE } from '../data/noise';
import { buildingAt, isDoorClosed, setDoorOpen } from './map';
import { emitNoise } from './noise';
import { tileCenter, tileOf } from './types';
import { isAlive } from './unit';
import type { World } from './world';

/**
 * Doors and building visits, once per tick after movement. A soldier or zombie standing on a closed
 * door opens it (no extra time) with a small footstep-kind noise. Doors never close again (yet).
 * A soldier standing inside a building marks it visited (roofs, exploration stats).
 */
export function stepDoors(world: World): void {
  const map = world.map;
  for (const m of [...world.units, ...world.zombies]) {
    if (!isAlive(m)) continue;
    const t = tileOf(m.pos);
    if (!isDoorClosed(map, t.x, t.y)) continue;
    setDoorOpen(map, t.x, t.y, true);
    world.stats.doorsOpened++;
    emitNoise(world, tileCenter(t), NOISE.doorNoiseRadius, 'step');
  }
  for (const u of world.units) {
    if (!isAlive(u)) continue;
    const b = buildingAt(map, tileOf(u.pos));
    if (b < 0 || world.visitedBuildings.includes(b)) continue;
    world.visitedBuildings.push(b);
    reportBuildingEntered(world);
    world.visitedBuildings.sort((a, c) => a - c);
  }
}
