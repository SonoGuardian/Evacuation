import Phaser from 'phaser';
import type { GridMap } from '../sim/map';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/**
 * Fog with memory (TASK 8d): never-seen tiles are black (above roofs and doors), remembered tiles
 * are dimmed, visible tiles are clear. Redrawn only when visibility or memory changes.
 */
export class FogView {
  private readonly dim: Phaser.GameObjects.Graphics;
  private readonly black: Phaser.GameObjects.Graphics;
  private lastVisible: Uint8Array | null = null;
  private lastMemory = -1;

  constructor(scene: Phaser.Scene) {
    this.dim = scene.add.graphics().setDepth(LAYER.fogDim);
    this.black = scene.add.graphics().setDepth(LAYER.fog);
  }

  draw(map: GridMap, visible: Uint8Array, seen: Uint8Array, memoryVersion: number): void {
    if (this.lastVisible !== visible) {
      this.lastVisible = visible;
      this.dim.clear().fillStyle(PALETTE.fog, PALETTE.fogAlpha);
      fillRuns(this.dim, map, (i) => visible[i] === 0 && seen[i] === 1);
    }
    if (this.lastMemory !== memoryVersion) {
      this.lastMemory = memoryVersion;
      this.black.clear().fillStyle(PALETTE.unseen, 1);
      fillRuns(this.black, map, (i) => seen[i] === 0);
    }
  }
}

/** Merge runs of matching tiles into one rectangle per row. */
function fillRuns(g: Phaser.GameObjects.Graphics, map: GridMap, match: (i: number) => boolean): void {
  for (let y = 0; y < map.height; y++) {
    let runStart = -1;
    for (let x = 0; x <= map.width; x++) {
      const hit = x < map.width && match(y * map.width + x);
      if (hit && runStart < 0) runStart = x;
      if (!hit && runStart >= 0) {
        g.fillRect(runStart * T, y * T, (x - runStart) * T, T);
        runStart = -1;
      }
    }
  }
}
