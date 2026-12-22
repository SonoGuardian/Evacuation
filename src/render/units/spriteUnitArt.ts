import Phaser from 'phaser';
import type { UnitKindMapping, UnitPackMapping } from '../../data/art/unitPack';
import type { ClipName } from '../../data/units/anim';
import { UNIT_ART, UNIT_KIND_DEFS, type UnitKind } from '../../data/units/unitKinds';
import type { UnitArt, UnitFrame } from '../art/unitArt';
import type { AnimPick, ClipSpec } from './animator';
import type { UnitAppearance } from './appearance';
import { recolorPixels } from './recolor';

/**
 * Sprite bodies from a character pack mapping (TASK 10c). Kinds or clips the pack lacks fall back to
 * `fallback` (the procedural bodies). With a recolour mask, one baked sheet per distinct look is cached.
 * Frame layout: a clip's frames run left to right from `start` on `row`; for 4dir/8dir packs direction
 * d of that clip is on row `row + d`.
 */
export class SpriteUnitArt implements UnitArt {
  readonly id: string;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapping: UnitPackMapping,
    private readonly sheets: ReadonlyMap<string, HTMLImageElement>,
    private readonly fallback: UnitArt,
    private readonly tileSize: number,
  ) {
    this.id = mapping.id;
  }

  private kind(kind: UnitKind): UnitKindMapping | undefined {
    const m = this.mapping.kinds[kind];
    return m && this.sheets.has(m.sheet) ? m : undefined;
  }

  directions(kind: UnitKind) {
    return this.kind(kind)?.directions ?? this.fallback.directions(kind);
  }

  clips(kind: UnitKind): Partial<Record<ClipName, ClipSpec>> {
    const m = this.kind(kind);
    return m ? (m.clips as Partial<Record<ClipName, ClipSpec>>) : this.fallback.clips(kind);
  }

  frame(app: UnitAppearance, pick: AnimPick): UnitFrame {
    const m = this.kind(app.kind);
    const clip = m?.clips[pick.clip];
    if (!m || !clip) return this.fallback.frame(app, pick);
    const sheetId = clip.sheet && this.sheets.has(clip.sheet) ? clip.sheet : m.sheet;
    const img = this.sheets.get(sheetId)!;
    const colors = app.soldier?.colors ?? app.zombie?.colors;
    const key = m.recolorMask && colors && this.sheets.has(m.recolorMask) ? this.baked(sheetId, m, app.key, colors) : this.plain(sheetId, m);
    const cols = Math.max(1, Math.floor(img.width / m.frameW));
    const row = (clip.row ?? 0) + (m.directions === 'rotate' ? 0 : pick.dir);
    const frame = row * cols + (clip.start ?? 0) + pick.frame;
    const footprint = UNIT_ART.footprint * UNIT_KIND_DEFS[app.kind].scale * (m.scale ?? 1);
    return { key, frame, scale: (footprint * this.tileSize) / m.frameW, procedural: false };
  }

  private plain(sheetId: string, m: UnitKindMapping): string {
    const key = `unitsheet:${sheetId}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addSpriteSheet(key, this.sheets.get(sheetId)!, { frameWidth: m.frameW, frameHeight: m.frameH });
    return key;
  }

  private baked(sheetId: string, m: UnitKindMapping, lookKey: string, colors: { skin: number; uniform: number; accent: number }): string {
    const key = `unitsheet:${sheetId}:${lookKey}`;
    if (this.scene.textures.exists(key)) return key;
    const img = this.sheets.get(sheetId)!;
    const mask = this.sheets.get(m.recolorMask!)!;
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    if (!c) return this.plain(sheetId, m);
    c.drawImage(mask, 0, 0);
    const maskPx = c.getImageData(0, 0, img.width, img.height).data;
    c.clearRect(0, 0, img.width, img.height);
    c.drawImage(img, 0, 0);
    const px = c.getImageData(0, 0, img.width, img.height);
    recolorPixels(px.data, maskPx, colors);
    c.putImageData(px, 0, 0);
    this.scene.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth: m.frameW, frameHeight: m.frameH });
    return key;
  }
}
