import Phaser from 'phaser';
import { type ArtKind, artKind } from '../../data/art/kinds';
import { VISUALS } from '../../data/visuals';
import { type ArtPack, textureKey } from './artPack';
import { PROCEDURAL_PACK } from './proceduralPack';

/**
 * Lazily builds one Phaser canvas texture per kind/variant/state (TASK 9a). Asks the active pack
 * first and falls back to the procedural pack, so every key always exists. Textures are rendered at
 * `VISUALS.textureTileSize` pixels per tile and scaled down on screen (crisp up to 2x zoom at DPR 2).
 */
export class ArtLibrary {
  private readonly made = new Set<string>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pack: ArtPack | null,
    readonly tilePx = VISUALS.textureTileSize,
  ) {}

  /** Returns the texture key, creating the texture on first use. */
  key(kind: ArtKind, variant = 0, state = ''): string {
    const def = artKind(kind);
    const v = def.variants > 0 ? variant % def.variants : 0;
    const st = state || def.states[0] || '';
    const key = textureKey(kind, v, st);
    if (this.made.has(key) && this.scene.textures.exists(key)) return key;
    const { w: tw, h: th } = def.size;
    const tex = this.scene.textures.createCanvas(key, Math.ceil(tw * this.tilePx), Math.ceil(th * this.tilePx));
    if (!tex) return key;
    const ctx = tex.getContext();
    const req = { kind, variant: v, state: st, tilesW: tw, tilesH: th, tilePx: this.tilePx };
    const usedPack = this.pack?.has(kind, v, st) && this.pack.paint(ctx, req);
    if (!usedPack) PROCEDURAL_PACK.paint(ctx, req);
    tex.refresh();
    const filter = usedPack && this.pack?.filter === 'nearest' ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
    tex.setFilter(filter);
    this.made.add(key);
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
