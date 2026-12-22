import type { ArtKind } from '../../data/art/kinds';
import { type ArtPackMapping, type SpriteRef, findSprite } from '../../data/art/types';
import type { ArtPack, PaintRequest } from './artPack';

/** Sheets as drawable images, keyed by sheet id (filled by the loader). */
export type SheetImages = ReadonlyMap<string, CanvasImageSource>;

/**
 * Image-atlas pack (TASK 9a): paints a sheet rectangle from the mapping, with rotation, extra scale
 * and tint. A kind missing from the mapping, or whose sheet failed to load, reports `has() = false`
 * so the library falls back to procedural.
 */
export function createAtlasPack(mapping: ArtPackMapping, sheets: SheetImages): ArtPack {
  const ref = (kind: ArtKind, variant: number, state: string) => {
    const r = findSprite(mapping, kind, variant, state);
    return r && sheets.has(r.sheet) ? r : null;
  };
  return {
    id: mapping.id,
    filter: mapping.filter,
    has: (kind, variant, state) => ref(kind, variant, state) !== null,
    paint(ctx, req: PaintRequest) {
      const r = ref(req.kind, req.variant, req.state);
      if (!r) return false;
      const img = sheets.get(r.sheet)!;
      const w = req.tilesW * req.tilePx;
      const h = req.tilesH * req.tilePx;
      ctx.save();
      ctx.imageSmoothingEnabled = mapping.filter === 'linear';
      drawSprite(ctx, img, r, w, h);
      if (r.tint !== undefined) {
        // Multiply the colour in, then cut back to the sprite's own alpha.
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `#${r.tint.toString(16).padStart(6, '0')}`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'destination-in';
        drawSprite(ctx, img, r, w, h);
      }
      ctx.restore();
      return true;
    },
  };
}

function drawSprite(ctx: CanvasRenderingContext2D, img: CanvasImageSource, r: SpriteRef, w: number, h: number): void {
  const [sx, sy, sw, sh] = r.rect;
  const quarter = r.rotation === 90 || r.rotation === 270;
  const s = r.scale ?? 1;
  const dw = (quarter ? h : w) * s;
  const dh = (quarter ? w : h) * s;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(((r.rotation ?? 0) * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}
