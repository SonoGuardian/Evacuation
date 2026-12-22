import { OUTFIT_SETS, ZOMBIE_SKIN, ZOMBIE_VARIANTS, outfitSet } from '../../data/units/outfits';
import type { Zombie } from '../../sim/unit';
import type { BodyColors } from './bodyPainter';

export interface ZombieVariant {
  key: string;
  colors: BodyColors;
  torn: boolean;
  /** Size jitter (TASK 10e), applied on top of the type scale. */
  scale: number;
}

/** Deterministic 32-bit hash of a few integers (cosmetic only, never Math.random). */
function hash(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h ^= p | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
  }
  return h >>> 0;
}

/**
 * Appearance of one zombie (TASK 10e): variant index from hash(zombieId, mapSeed) within the type's
 * variant count, outfit from where it spawned, skin tone, torn clothes and a small size jitter.
 */
export function zombieVariant(z: Zombie, mapSeed: number): ZombieVariant {
  const count = ZOMBIE_VARIANTS.perType[z.type] ?? 4;
  const v = hash(z.id, mapSeed) % count;
  const setId = outfitSet(z.origin);
  const set = OUTFIT_SETS[setId];
  const seed = hash(v, z.type.length, setId.length * 31 + z.type.charCodeAt(0));
  const outfit = set[seed % set.length];
  const skin = ZOMBIE_SKIN[(seed >>> 8) % ZOMBIE_SKIN.length];
  const torn = ((seed >>> 16) % 100) / 100 < ZOMBIE_VARIANTS.tornChance;
  const jitter = ((((seed >>> 4) % 201) - 100) / 100) * ZOMBIE_VARIANTS.scaleJitter;
  return {
    key: `${setId}${v}`,
    colors: { skin, hair: 0x2b2a24, uniform: outfit.clothes, accent: outfit.accent, gear: outfit.accent },
    torn,
    scale: 1 + jitter,
  };
}
