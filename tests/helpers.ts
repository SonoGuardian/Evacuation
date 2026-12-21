import { CITY_BLOCK_MAP } from '../src/data/maps';
import { SIM_CONFIG } from '../src/data/sim';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SimController } from '../src/sim/controller';
import { type GridMap, TILE, createMap, setTile } from '../src/sim/map';
import { createWorld } from '../src/sim/world';

export function makeController(seed = 42): SimController {
  return new SimController(createWorld(seed, CITY_BLOCK_MAP, STARTING_SQUAD), SIM_CONFIG);
}

/** Build a map from ASCII rows: '.' floor, '#' wall, 'D' door, 'C' cover. */
export function asciiMap(rows: string[]): GridMap {
  const map = createMap(rows[0].length, rows.length);
  const codes: Record<string, (typeof TILE)[keyof typeof TILE]> = {
    '.': TILE.Floor,
    '#': TILE.Wall,
    D: TILE.Door,
    C: TILE.Cover,
  };
  rows.forEach((row, y) => [...row].forEach((ch, x) => setTile(map, x, y, codes[ch])));
  return map;
}

export function runTicks(c: SimController, n: number): void {
  for (let i = 0; i < n; i++) c.tick();
}
