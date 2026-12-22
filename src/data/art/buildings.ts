import type { ArtKind } from './kinds';

/**
 * Look of each building type (TASK 9c): floor material, roof kind, wall tint, glyph shown on the roof,
 * and which interior props its furniture tiles become (picked by tile hash). Keyed by blueprint id.
 */
export interface BuildingArt {
  floor: ArtKind;
  roof: ArtKind;
  /** Multiplied into wall and roof art (0xRRGGBB). */
  tint: number;
  glyph: ArtKind;
  furniture: readonly ArtKind[];
}

export const BUILDING_ART: Readonly<Record<string, BuildingArt>> = {
  house: { floor: 'floor.wood', roof: 'roof.tile', tint: 0xc9b8a4, glyph: 'glyph.house', furniture: ['prop.table', 'prop.sofa', 'prop.bed'] },
  apartments: { floor: 'floor.carpet', roof: 'roof.flat', tint: 0xb9b3ab, glyph: 'glyph.apartments', furniture: ['prop.sofa', 'prop.table', 'prop.bed'] },
  shop: { floor: 'floor.tile', roof: 'roof.flat', tint: 0xb8bcc0, glyph: 'glyph.shop', furniture: ['prop.shelf', 'prop.counter'] },
  supermarket: { floor: 'floor.tile', roof: 'roof.metal', tint: 0xb4bcc0, glyph: 'glyph.supermarket', furniture: ['prop.shelf'] },
  gasstation: { floor: 'floor.tile', roof: 'roof.metal', tint: 0xc0bcae, glyph: 'glyph.gasstation', furniture: ['prop.shelf', 'prop.counter'] },
  clinic: { floor: 'floor.clinic', roof: 'roof.flat', tint: 0xd0d4d4, glyph: 'glyph.clinic', furniture: ['prop.bed', 'prop.desk'] },
  police: { floor: 'floor.linoleum', roof: 'roof.tar', tint: 0xa8b0b8, glyph: 'glyph.police', furniture: ['prop.desk', 'prop.locker', 'prop.cell'] },
  school: { floor: 'floor.checker', roof: 'roof.tar', tint: 0xc4b09c, glyph: 'glyph.school', furniture: ['prop.desk', 'prop.table'] },
  warehouse: { floor: 'floor.concrete', roof: 'roof.metal', tint: 0xa9a69c, glyph: 'glyph.warehouse', furniture: ['prop.pallet', 'prop.shelf'] },
  parking: { floor: 'ground.parking', roof: 'roof.flat', tint: 0xa0a0a0, glyph: 'glyph.parking', furniture: ['prop.compact'] },
};

/** Used for a blueprint id that has no entry (keeps new buildings drawable before art is added). */
export const DEFAULT_BUILDING_ART: BuildingArt = { floor: 'floor.concrete', roof: 'roof.flat', tint: 0xb0b0b0, glyph: 'glyph.warehouse', furniture: ['prop.table'] };

export function buildingArt(type: string): BuildingArt {
  return BUILDING_ART[type] ?? DEFAULT_BUILDING_ART;
}
