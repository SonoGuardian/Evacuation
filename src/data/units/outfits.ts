import type { ZombieTypeId } from '../zombies';

/**
 * Zombie outfits by where they spawned (TASK 10e). A police-uniform zombie near a street hints at the
 * police station before you enter it. Colours 0xRRGGBB; `accent` marks a detail (badge, cross, stripe).
 */
export type OutfitSetId = 'civilian' | 'medical' | 'police' | 'workwear' | 'casual';

export interface Outfit {
  clothes: number;
  accent: number;
}

export const OUTFIT_SETS: Record<OutfitSetId, readonly Outfit[]> = {
  civilian: [
    { clothes: 0x4e5248, accent: 0x3a3c36 },
    { clothes: 0x5c4a40, accent: 0x40342c },
    { clothes: 0x3e4652, accent: 0x2c323a },
    { clothes: 0x5a5650, accent: 0x44403a },
  ],
  medical: [
    { clothes: 0x8a9a96, accent: 0x6a2a26 },
    { clothes: 0x6a8a86, accent: 0x6a2a26 },
    { clothes: 0x9a9a92, accent: 0x4a5a6a },
  ],
  police: [
    { clothes: 0x2a3444, accent: 0x9a8a4a },
    { clothes: 0x323a48, accent: 0x9a8a4a },
  ],
  workwear: [
    { clothes: 0x6a5a34, accent: 0x9a6a2a },
    { clothes: 0x44505a, accent: 0x8a7a3a },
    { clothes: 0x5a4a3a, accent: 0x9a6a2a },
  ],
  casual: [
    { clothes: 0x5a3a3a, accent: 0x7a6a5a },
    { clothes: 0x3a4a5a, accent: 0x8a8a7a },
    { clothes: 0x5a5a3a, accent: 0x6a5a4a },
  ],
};

/** Spawn origin (`'street'` or a building type id) -> outfit set. Unknown origins fall back to civilian. */
export const ORIGIN_OUTFITS: Record<string, OutfitSetId> = {
  street: 'civilian',
  house: 'civilian',
  apartments: 'civilian',
  shop: 'civilian',
  supermarket: 'civilian',
  parking: 'civilian',
  gasstation: 'workwear',
  warehouse: 'workwear',
  clinic: 'medical',
  police: 'police',
  school: 'casual',
};

export function outfitSet(origin: string): OutfitSetId {
  return ORIGIN_OUTFITS[origin] ?? 'civilian';
}

/** Dead-skin tones zombies pick from. */
export const ZOMBIE_SKIN: readonly number[] = [0x8c937c, 0x9a9a86, 0x7a8470, 0xa09a88, 0x868c78];

export const ZOMBIE_VARIANTS = {
  /** Appearance variants per type (skin x outfit x torn are drawn from this many seeds). */
  perType: { walker: 6, runner: 4 } as Record<ZombieTypeId, number>,
  /** Scale jitter, +- fraction. */
  scaleJitter: 0.04,
  /** Chance a variant has torn clothing. */
  tornChance: 0.4,
} as const;
