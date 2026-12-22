import type { ArtKind } from '../../../data/art/kinds';
import { BUILDING_DRAWERS } from './building';
import { CONTAINER_DRAWERS } from './containers';
import { FX_DRAWERS } from './fx';
import { GLYPH_DRAWERS } from './glyphs';
import { GROUND_DRAWERS } from './ground';
import { PROP_DRAWERS } from './props';
import type { Drawer } from './util';
import { VEHICLE_DRAWERS } from './vehicles';

/** Procedural drawer for every ArtKind (the compiler checks completeness). */
export const DRAWERS: Record<ArtKind, Drawer> = {
  ...GROUND_DRAWERS,
  ...BUILDING_DRAWERS,
  ...GLYPH_DRAWERS,
  ...VEHICLE_DRAWERS,
  ...PROP_DRAWERS,
  ...CONTAINER_DRAWERS,
  ...FX_DRAWERS,
};

export type { Drawer, PaintParams } from './util';
