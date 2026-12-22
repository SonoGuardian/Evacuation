import Phaser from 'phaser';
import { artKind } from '../../data/art/kinds';
import { VISUALS } from '../../data/visuals';
import { RENDER_CONFIG } from '../config';
import { LAYER } from './layers';
import type { ArtLibrary } from './library';
import type { MapArt, Shade, Stamp } from './stamps';

const T = RENDER_CONFIG.tileSize;

type Pass = { stamps: (a: MapArt) => Stamp[] } | { shades: (a: MapArt) => Shade[] };

/** Bake order inside each chunk (layers.ts: ground -> decals -> floors -> shadows -> props -> walls). */
const PASSES: readonly Pass[] = [
  { stamps: (a) => a.ground },
  { stamps: (a) => a.decals },
  { stamps: (a) => a.floors },
  { shades: (a) => a.shadows },
  { stamps: (a) => a.props },
  { stamps: (a) => a.walls },
  { shades: (a) => a.edges },
];

/**
 * Bakes the static map art into RenderTextures of `VISUALS.chunkTiles` square (TASK 9b), so the
 * whole map costs a handful of draw calls a frame. Pieces that cross a chunk border are stamped into
 * every chunk they touch (clipped there), so chunk edges have no seams.
 */
export class MapBake {
  readonly chunks: Phaser.GameObjects.RenderTexture[] = [];
  /** Approximate texture memory of the chunks, in bytes (dev budget log). */
  readonly bytes: number;

  constructor(scene: Phaser.Scene, mapW: number, mapH: number, art: MapArt, lib: ArtLibrary, res: number) {
    const size = VISUALS.chunkTiles;
    const cols = Math.ceil(mapW / size);
    const rows = Math.ceil(mapH / size);
    const buckets = PASSES.map(() => Array.from({ length: cols * rows }, () => [] as (Stamp | Shade)[]));
    PASSES.forEach((pass, pi) => {
      const items: (Stamp | Shade)[] = 'stamps' in pass ? pass.stamps(art) : pass.shades(art);
      for (const it of items) {
        const c0 = Math.max(0, Math.floor(it.x / size));
        const c1 = Math.min(cols - 1, Math.floor((it.x + it.w - 1e-6) / size));
        const r0 = Math.max(0, Math.floor(it.y / size));
        const r1 = Math.min(rows - 1, Math.floor((it.y + it.h - 1e-6) / size));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) buckets[pi][r * cols + c].push(it);
      }
    });
    const g = scene.make.graphics({}, false);
    let bytes = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tw = Math.min(size, mapW - c * size);
        const th = Math.min(size, mapH - r * size);
        const x0 = c * size * T;
        const y0 = r * size * T;
        const rt = scene.add.renderTexture(x0, y0, tw * T * res, th * T * res).setOrigin(0, 0).setScale(1 / res).setDepth(LAYER.ground);
        bytes += tw * T * res * th * T * res * 4;
        PASSES.forEach((pass, pi) => {
          const list = buckets[pi][r * cols + c];
          if (list.length === 0) return;
          if ('stamps' in pass) this.stampAll(rt, list as Stamp[], lib, x0, y0, res);
          else this.shadeAll(rt, g, list as Shade[], x0, y0, res);
        });
        this.chunks.push(rt);
      }
    }
    g.destroy();
    this.bytes = bytes;
  }

  private stampAll(rt: Phaser.GameObjects.RenderTexture, list: Stamp[], lib: ArtLibrary, x0: number, y0: number, res: number): void {
    const scale = (T * res) / lib.tilePx;
    rt.beginDraw();
    for (const s of list) {
      const key = lib.key(s.kind, s.variant, s.state, s.tint);
      const def = artKind(s.kind);
      // Footprint centre; the texture (def.size) is rotated into the footprint around it.
      const cx = ((s.x + s.w / 2) * T - x0) * res;
      const cy = ((s.y + s.h / 2) * T - y0) * res;
      const quarter = s.rot === 90 || s.rot === 270;
      const sx = quarter ? (s.h / def.size.w) : (s.w / def.size.w);
      const sy = quarter ? (s.w / def.size.h) : (s.h / def.size.h);
      rt.stamp(key, undefined, cx, cy, { angle: s.rot, scaleX: scale * sx, scaleY: scale * sy, alpha: s.alpha ?? 1, originX: 0.5, originY: 0.5, skipBatch: true });
    }
    rt.endDraw();
  }

  private shadeAll(rt: Phaser.GameObjects.RenderTexture, g: Phaser.GameObjects.Graphics, list: Shade[], x0: number, y0: number, res: number): void {
    g.clear();
    for (const s of list) g.fillStyle(s.color, s.alpha).fillRect((s.x * T - x0) * res, (s.y * T - y0) * res, s.w * T * res, s.h * T * res);
    rt.draw(g);
  }

  destroy(): void {
    for (const c of this.chunks) c.destroy();
    this.chunks.length = 0;
  }
}
