import Phaser from 'phaser';
import { buildingArt } from '../data/art/buildings';
import { type GridMap, TILE } from '../sim/map';
import { pick } from './art/hash';
import { LAYER } from './art/layers';
import type { ArtLibrary } from './art/library';
import { RENDER_CONFIG } from './config';
import { DISPLAY_PREFS } from './displayPrefs';

const T = RENDER_CONFIG.tileSize;
const FADE_MS = 350;
const EDGE = 0x1a1b1c;
const DOOR_MARK = 0xd9c7a0;

interface Roof {
  id: number;
  box: { x0: number; y0: number; x1: number; y1: number };
  rt: Phaser.GameObjects.RenderTexture;
  glyph: Phaser.GameObjects.Image;
  shown: boolean;
}

/**
 * Roofs (TASK 9c): one baked texture per building, tinted per type, with a parapet edge, small marks
 * where the entrances are, and the building-type glyph at the centre. A roof hides the interior until
 * a soldier has entered the building (world.visitedBuildings), then fades out and stays off.
 */
export class RoofView {
  private readonly roofs: Roof[] = [];

  constructor(private readonly scene: Phaser.Scene, map: GridMap, lib: ArtLibrary, seed: number) {
    const boxes = buildingBoxes(map);
    const g = scene.make.graphics({}, false);
    for (const b of map.buildings) {
      const box = boxes[b.id];
      if (!box || !b.roof) continue;
      const art = buildingArt(b.type);
      const w = (box.x1 - box.x0 + 1) * T;
      const h = (box.y1 - box.y0 + 1) * T;
      const rt = scene.add.renderTexture(box.x0 * T, box.y0 * T, w, h).setOrigin(0, 0).setDepth(LAYER.roofs);
      const scale = T / lib.tilePx;
      rt.beginDraw();
      for (let y = box.y0; y <= box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          if (map.buildingId[y * map.width + x] !== b.id) continue;
          const key = lib.key(art.roof, pick(x, y, seed, 3, 40), '', art.tint);
          rt.stamp(key, undefined, (x - box.x0 + 0.5) * T, (y - box.y0 + 0.5) * T, { scale, skipBatch: true });
        }
      }
      rt.endDraw();
      g.clear();
      g.lineStyle(3, EDGE, 0.9).strokeRect(1.5, 1.5, w - 3, h - 3); // parapet
      g.lineStyle(1, 0xffffff, 0.12).strokeRect(4, 4, w - 8, h - 8);
      for (let y = box.y0; y <= box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          if (map.tiles[y * map.width + x] !== TILE.Door) continue;
          // Entrance mark on the roof edge, so doors read even with the roof on.
          const px = (x - box.x0) * T;
          const py = (y - box.y0) * T;
          const vertical = x === box.x0 || x === box.x1;
          g.fillStyle(EDGE, 1).fillRect(px + (vertical ? 0 : 6), py + (vertical ? 6 : 0), vertical ? 7 : T - 12, vertical ? T - 12 : 7);
          g.fillStyle(DOOR_MARK, 0.9).fillRect(px + (vertical ? 1.5 : 7.5), py + (vertical ? 7.5 : 1.5), vertical ? 4 : T - 15, vertical ? T - 15 : 4);
        }
      }
      rt.draw(g);
      const size = Math.min(2, Math.max(1, Math.min(box.x1 - box.x0, box.y1 - box.y0) * 0.35)) * T;
      const glyph = scene.add
        .image(box.x0 * T + w / 2, box.y0 * T + h / 2, lib.key(art.glyph))
        .setDisplaySize(size, size)
        .setAlpha(0.85)
        .setDepth(LAYER.roofs + 0.1);
      this.roofs.push({ id: b.id, box, rt, glyph, shown: true });
    }
    g.destroy();
  }

  /** Hide the roofs of visited buildings (fade unless reduced motion). */
  update(visited: readonly number[]): void {
    for (const r of this.roofs) {
      if (!r.shown || !visited.includes(r.id)) continue;
      r.shown = false;
      if (DISPLAY_PREFS.reduceMotion) {
        r.rt.setVisible(false);
        r.glyph.setVisible(false);
      } else {
        this.scene.tweens.add({ targets: [r.rt, r.glyph], alpha: 0, duration: FADE_MS, onComplete: () => { r.rt.setVisible(false); r.glyph.setVisible(false); } });
      }
    }
  }

  /** Roof centre and glyph per building with its roof still on (labels and zoom LOD use this). */
  get visible(): readonly { id: number; x: number; y: number; w: number; h: number }[] {
    return this.roofs.filter((r) => r.shown).map((r) => ({ id: r.id, x: r.box.x0, y: r.box.y0, w: r.box.x1 - r.box.x0 + 1, h: r.box.y1 - r.box.y0 + 1 }));
  }
}

export function buildingBoxes(map: GridMap): { x0: number; y0: number; x1: number; y1: number }[] {
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let i = 0; i < map.width * map.height; i++) {
    const b = map.buildingId[i];
    if (b < 0) continue;
    const x = i % map.width;
    const y = Math.floor(i / map.width);
    const box = (boxes[b] ??= { x0: x, y0: y, x1: x, y1: y });
    box.x0 = Math.min(box.x0, x);
    box.y0 = Math.min(box.y0, y);
    box.x1 = Math.max(box.x1, x);
    box.y1 = Math.max(box.y1, y);
  }
  return boxes;
}
