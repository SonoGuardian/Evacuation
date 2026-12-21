import Phaser from 'phaser';
import type { GridMap } from '../sim/map';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';

const T = RENDER_CONFIG.tileSize;

/** Darkens tiles the squad can't currently see. Redrawn only when visibility changes. */
export class FogView {
  private readonly g: Phaser.GameObjects.Graphics;
  private last: Uint8Array | null = null;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(12);
  }

  draw(map: GridMap, visible: Uint8Array): void {
    if (this.last === visible) return;
    this.last = visible;
    const g = this.g;
    g.clear();
    g.fillStyle(PALETTE.fog, PALETTE.fogAlpha);
    for (let y = 0; y < map.height; y++) {
      // Merge runs of hidden tiles into one rectangle per row.
      let runStart = -1;
      for (let x = 0; x <= map.width; x++) {
        const hidden = x < map.width && visible[y * map.width + x] === 0;
        if (hidden && runStart < 0) runStart = x;
        if (!hidden && runStart >= 0) {
          g.fillRect(runStart * T, y * T, (x - runStart) * T, T);
          runStart = -1;
        }
      }
    }
  }
}
