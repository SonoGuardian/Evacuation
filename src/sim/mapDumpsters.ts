import { SEARCH } from '../data/containers';
import type { CityMapConfig } from '../data/maps';
import { TILE, getTile } from './map';
import type { GridMap } from './map';
import { tryPlace } from './mapCover';
import type { Rng } from './rng';

/**
 * Dumpsters (TASK 8c outdoor containers): 1-tile cover props on outdoor ground right against a
 * building wall, `SEARCH.dumpstersPer100` per 100 candidate tiles.
 */
export function placeDumpsters(map: GridMap, rng: Rng, cfg: CityMapConfig): void {
  const candidates: number[] = [];
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      const i = y * map.width + x;
      if (map.buildingId[i] >= 0 || map.tiles[i] !== TILE.Floor) continue;
      const nextToWall = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => getTile(map, x + dx, y + dy) === TILE.Wall && map.buildingId[(y + dy) * map.width + x + dx] >= 0);
      if (nextToWall) candidates.push(i);
    }
  }
  const count = Math.round((candidates.length * SEARCH.dumpstersPer100) / 100);
  for (let n = 0; n < count && candidates.length > 0; n++) {
    for (let attempt = 0; attempt < 8 && candidates.length > 0; attempt++) {
      const k = rng.int(0, candidates.length - 1);
      const i = candidates[k];
      candidates.splice(k, 1);
      if (tryPlace(map, cfg, { kind: 'dumpster', x: i % map.width, y: Math.floor(i / map.width), w: 1, h: 1 })) break;
    }
  }
}
