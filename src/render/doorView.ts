import Phaser from 'phaser';
import { type GridMap, TILE } from '../sim/map';
import { LAYER } from './art/layers';
import type { ArtLibrary } from './art/library';
import { RENDER_CONFIG } from './config';

const T = RENDER_CONFIG.tileSize;

/**
 * Doors (TASK 9c): one image per door tile showing the state the player last saw (fog memory):
 * closed = leaf across the opening; open = leaf against the jamb and a swing arc. Rotated to run
 * along its wall. Below the roofs (the roof edge carries an entrance mark instead).
 */
export class DoorView {
  private readonly doors: { i: number; img: Phaser.GameObjects.Image; open: boolean }[] = [];
  private readonly closedKey: string;
  private readonly openKey: string;
  /** Door tiles that just opened (for the dust effect). */
  readonly opened: number[] = [];

  constructor(scene: Phaser.Scene, map: GridMap, lib: ArtLibrary) {
    this.closedKey = lib.key('door', 0, 'closed');
    this.openKey = lib.key('door', 0, 'open');
    for (let i = 0; i < map.tiles.length; i++) {
      if (map.tiles[i] !== TILE.Door) continue;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      const vertical = isWallish(map, x, y - 1) && isWallish(map, x, y + 1);
      const img = scene.add
        .image((x + 0.5) * T, (y + 0.5) * T, this.closedKey)
        .setDisplaySize(T, T)
        .setAngle(vertical ? 90 : 0)
        .setDepth(LAYER.doors);
      this.doors.push({ i, img, open: false });
    }
  }

  /** `seen`: door states as last seen (same layout as map.doorOpen). */
  update(seen: readonly number[]): void {
    this.opened.length = 0;
    for (const d of this.doors) {
      const open = seen[d.i] === 1;
      if (open === d.open) continue;
      d.open = open;
      d.img.setTexture(open ? this.openKey : this.closedKey);
      if (open) this.opened.push(d.i);
    }
  }
}

function isWallish(map: GridMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  const t = map.tiles[y * map.width + x];
  return t === TILE.Wall || t === TILE.Window;
}
