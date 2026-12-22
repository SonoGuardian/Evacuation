/**
 * Soldier attributes (TASK 11a). 1..10; the baseline 5 changes nothing, so a soldier with all fives
 * plays exactly like the pre-TASK-11 role stats.
 */
export type AttributeId = 'aim' | 'reflex' | 'toughness' | 'perception' | 'stealth';
export type Attributes = Record<AttributeId, number>;

export const ATTRIBUTE_IDS: readonly AttributeId[] = ['aim', 'reflex', 'toughness', 'perception', 'stealth'];

export const ATTRIBUTES = {
  baseline: 5,
  min: 1,
  max: 10,
  /** Seeded variance added to the role template for new soldiers (inclusive). */
  variance: [-1, 2] as const,
} as const;

/** All attributes at the baseline: no effect. */
export function baselineAttributes(): Attributes {
  return { aim: 5, reflex: 5, toughness: 5, perception: 5, stealth: 5 };
}
