import Phaser from 'phaser';
import { type ArtKind, artKind } from '../../data/art/kinds';
import { VISUALS } from '../../data/visuals';
import { type ArtPack, textureKey } from './artPack';
import { type ColorMatrix, gradePixels, tintPixels } from './grading';
import { PROCEDURAL_PACK } from './proceduralPack';

/**
 * Lazily builds one Phaser canvas texture per kind/variant/state (TASK 9a). Asks the active pack
 * first and falls back to the procedural pack, so every key always exists. Textures are rendered at
 * `VISUALS.textureTileSize` pixels per tile and scaled down on screen (crisp up to 2x zoom at DPR 2).
 */
export class ArtLibrary {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pack: ArtPack | null,
    readonly tilePx = VISUALS.textureTileSize,
    /** Canvas renderer only: grade texture pixels here (WebGL grades the whole camera instead). */
    private readonly preGrade: ColorMatrix | null = null,
  ) {}

  /** Returns the texture key, creating the texture on first use. `tint` multiplies the colours in. */
  key(kind: ArtKind, variant = 0, state = '', tint?: number): string {
    const def = artKind(kind);
    const v = def.variants > 0 ? variant % def.variants : 0;
    const st = state || def.states[0] || '';
    const key = textureKey(kind, v, st) + (tint === undefined ? '' : `:t${tint.toString(16)}`);
    if (this.scene.textures.exists(key)) return key; // textures outlive a mission; reuse them
    const { w: tw, h: th } = def.size;
    const tex = this.scene.textures.createCanvas(key, Math.ceil(tw * this.tilePx), Math.ceil(th * this.tilePx));
    if (!tex) return key;
    const ctx = tex.getContext();
    const req = { kind, variant: v, state: st, tilesW: tw, tilesH: th, tilePx: this.tilePx };
    const usedPack = this.pack?.has(kind, v, st) && this.pack.paint(ctx, req);
    if (!usedPack) PROCEDURAL_PACK.paint(ctx, req);
    if (tint !== undefined || this.preGrade) {
      const img = ctx.getImageData(0, 0, tex.width, tex.height);
      if (tint !== undefined) tintPixels(img.data, tint);
      if (this.preGrade) gradePixels(img.data, this.preGrade);
      ctx.putImageData(img, 0, 0);
    }
    tex.refresh();
    const filter = usedPack && this.pack?.filter === 'nearest' ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
    tex.setFilter(filter);
    return key;
  }

  /** Number of variants for a kind (at least 1). */
  variants(kind: ArtKind): number {
    return Math.max(1, artKind(kind).variants);
  }

  /** Scale that maps a texture to world size (one tile = `tileSize` world px). */
  scaleFor(tileSize: number): number {
    return tileSize / this.tilePx;
  }
}
