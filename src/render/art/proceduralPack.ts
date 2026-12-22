import { DRAWERS } from './draw';
import { U } from './draw/util';
import { hash2 } from './hash';
import type { ArtPack, PaintRequest } from './artPack';

/** Procedural fallback: every kind has a drawer, so the game runs without any image file. */
export const PROCEDURAL_PACK: ArtPack = {
  id: 'procedural',
  filter: 'linear',
  has: (kind) => kind in DRAWERS,
  paint(ctx, req: PaintRequest) {
    const drawer = DRAWERS[req.kind];
    if (!drawer) return false;
    ctx.save();
    const s = req.tilePx / U;
    ctx.scale(s, s);
    drawer(ctx, {
      w: req.tilesW,
      h: req.tilesH,
      variant: req.variant,
      state: req.state,
      seed: hash2(req.variant, req.state.length, 0x9e37),
    });
    ctx.restore();
    return true;
  },
};
