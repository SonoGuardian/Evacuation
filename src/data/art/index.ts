import type { ArtPackMapping } from './types';

/**
 * Art packs (TASK 9a). Each pack is a mapping file next to this one; the raw pack lives in
 * art-source/<pack>/ and only the used sheets are copied to public/assets/<pack>/.
 * No pack is installed yet (art-source/ is empty), so every kind uses its procedural drawer.
 */
export const ART_PACKS: Readonly<Record<string, ArtPackMapping>> = {};

/** The pack the game uses; null = procedural only. */
export const ACTIVE_PACK_ID: string | null = null;

export function activePack(): ArtPackMapping | null {
  return ACTIVE_PACK_ID ? (ART_PACKS[ACTIVE_PACK_ID] ?? null) : null;
}

export type { ArtPackMapping, PackSheet, SpriteRef } from './types';
