/**
 * ArtKind registry (TASK 9a): everything drawable on the map, with its variants and states.
 * The active pack mapping (src/data/art/index.ts) may give a sprite for any kind; every kind also has a
 * procedural drawer (src/render/art/draw/), so the game runs with zero image files.
 */
export type ArtCategory = 'ground' | 'decal' | 'floor' | 'wall' | 'opening' | 'roof' | 'glyph' | 'prop' | 'container' | 'marker' | 'effect' | 'badge';

/** Legend sections (TASK 9g); kinds without one are not listed. */
export type LegendSection = 'terrain' | 'cover' | 'containers' | 'objectives' | 'enemies';

export interface ArtKindDef {
  category: ArtCategory;
  /** Deterministic look variants (picked by hash of x, y, map seed). */
  variants: number;
  /** Gameplay states that must look different. */
  states: readonly string[];
  /** Footprint in tiles of one texture. */
  size: { w: number; h: number };
  legend?: LegendSection;
}

const k = (category: ArtCategory, variants = 1, states: readonly string[] = ['default'], legend?: LegendSection, w = 1, h = 1): ArtKindDef => ({
  category,
  variants,
  states,
  size: { w, h },
  legend,
});

export const VEHICLE_STATES = ['intact', 'wrecked'] as const;
export const CONTAINER_STATES = ['unsearched', 'searched'] as const;
export const DOOR_STATES = ['closed', 'open'] as const;

export const ART_KINDS = {
  'ground.road': k('ground', 4, undefined, 'terrain'),
  'ground.alley': k('ground', 3, undefined, 'terrain'),
  'ground.sidewalk': k('ground', 4, undefined, 'terrain'),
  'ground.lot': k('ground', 3, undefined, 'terrain'),
  'ground.grass': k('ground', 3, undefined, 'terrain'),
  'ground.parking': k('ground', 2, undefined, 'terrain'),
  'decal.lane': k('decal'),
  'decal.crosswalk': k('decal'),
  'decal.curb': k('decal'),
  'decal.crack': k('decal', 3),
  'decal.stain': k('decal', 2),
  'decal.manhole': k('decal'),
  'decal.debris': k('decal', 2),
  'floor.wood': k('floor', 2, undefined, 'terrain'),
  'floor.tile': k('floor', 2, undefined, 'terrain'),
  'floor.clinic': k('floor', 2),
  'floor.linoleum': k('floor', 2),
  'floor.checker': k('floor', 1),
  'floor.concrete': k('floor', 3),
  'floor.carpet': k('floor', 2),
  wall: k('wall', 1, undefined, 'terrain'),
  door: k('opening', 1, DOOR_STATES, 'terrain'),
  window: k('opening', 1, undefined, 'terrain'),
  'roof.flat': k('roof', 3, undefined, 'terrain'),
  'roof.tar': k('roof', 2),
  'roof.metal': k('roof', 2),
  'roof.tile': k('roof', 2),
  'glyph.house': k('glyph'),
  'glyph.shop': k('glyph'),
  'glyph.clinic': k('glyph'),
  'glyph.police': k('glyph'),
  'glyph.school': k('glyph'),
  'glyph.supermarket': k('glyph'),
  'glyph.warehouse': k('glyph'),
  'glyph.apartments': k('glyph'),
  'glyph.gasstation': k('glyph'),
  'glyph.parking': k('glyph'),
  'prop.sedan': k('prop', 5, VEHICLE_STATES, 'cover', 1, 2),
  'prop.van': k('prop', 5, VEHICLE_STATES, undefined, 1, 2),
  'prop.pickup': k('prop', 5, VEHICLE_STATES, undefined, 1, 2),
  'prop.compact': k('prop', 5, VEHICLE_STATES, undefined, 1, 1),
  'prop.jersey': k('prop', 1, undefined, 'cover'),
  'prop.sandbags': k('prop', 2, undefined, 'cover'),
  'prop.fence': k('prop', 1),
  'prop.rubble': k('prop', 3, undefined, 'cover'),
  'prop.dumpster': k('prop', 1),
  'prop.tree': k('prop', 3, undefined, 'cover'),
  'prop.bush': k('prop', 2),
  'prop.pump': k('prop', 1),
  'prop.shelf': k('prop', 2, undefined, 'cover'),
  'prop.counter': k('prop', 1),
  'prop.desk': k('prop', 2),
  'prop.bed': k('prop', 1),
  'prop.locker': k('prop', 1),
  'prop.pallet': k('prop', 2),
  'prop.table': k('prop', 2),
  'prop.sofa': k('prop', 2),
  'prop.cell': k('prop', 1),
  'container.crate': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.cabinet': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.medcabinet': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.locker': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.shelf': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.trunk': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.dumpster': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.pile': k('container', 1, CONTAINER_STATES, 'containers'),
  'container.cache': k('container', 1, CONTAINER_STATES, 'containers'),
  'effect.muzzle': k('effect', 3),
  'effect.impact': k('effect', 2),
  'effect.stain': k('effect', 3),
  'effect.dust': k('effect', 1),
  'badge.sleeping': k('badge', 1, undefined, 'enemies'),
  'badge.wandering': k('badge', 1, undefined, 'enemies'),
  'badge.chasing': k('badge', 1, undefined, 'enemies'),
  'badge.investigating': k('badge', 1, undefined, 'enemies'),
  'badge.ghost': k('badge', 1, undefined, 'enemies'),
  'poi.container': k('marker'),
  'poi.item': k('marker'),
  'poi.extraction': k('marker'),
  'poi.hint': k('marker'),
  'poi.door': k('marker'),
} as const satisfies Record<string, ArtKindDef>;

export type ArtKind = keyof typeof ART_KINDS;
export const ART_KIND_IDS = Object.keys(ART_KINDS) as ArtKind[];

export function artKind(id: ArtKind): ArtKindDef {
  return ART_KINDS[id];
}
