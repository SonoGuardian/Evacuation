import type { BodyLookup } from './unitBodyView';
import { soldierAppearance, zombieAppearance } from './appearance';

/** Appearance per unit. TASK 10c: role/type defaults; 10d/10e replace them with looks and variants. */
export const DEFAULT_LOOKS: BodyLookup = {
  soldier: (u) => soldierAppearance(u),
  zombie: (z) => zombieAppearance(z),
};
