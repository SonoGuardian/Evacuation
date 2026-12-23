import type { GearId } from './items';
import type { Resources } from './resources';

/**
 * Workshop recipes (TASK 13d). Crafting is instant at the shelter. Ammo goes to the stock, gear to
 * the armory. `bench` recipes (ammo) count against the Workshop's per-run bench cap; `medkit` ones
 * against the Infirmary's per-run medkit allowance.
 */
export interface RecipeDef {
  id: string;
  /** Workshop tier needed (1 or 2); 0 = no Workshop needed (Infirmary recipes). */
  tier: number;
  cost: Partial<Resources>;
  /** Resources made per craft, or a piece of gear. */
  makes: { resources?: Partial<Resources>; item?: GearId };
  limit?: 'bench' | 'medkit';
}

export const RECIPES: readonly RecipeDef[] = [
  { id: 'vest-light', tier: 1, cost: { scrap: 4, parts: 2 }, makes: { item: 'vest-light' } },
  { id: 'boots-quiet', tier: 1, cost: { scrap: 3, parts: 1 }, makes: { item: 'boots-quiet' } },
  { id: 'suppressor', tier: 1, cost: { parts: 3, scrap: 1 }, makes: { item: 'suppressor' } },
  { id: 'mag-rifle', tier: 1, cost: { scrap: 1, parts: 1 }, makes: { resources: { 'ammo.rifle': 2 } }, limit: 'bench' },
  { id: 'mag-pdw', tier: 1, cost: { scrap: 1, parts: 1 }, makes: { resources: { 'ammo.pdw': 2 } }, limit: 'bench' },
  { id: 'vest-heavy', tier: 2, cost: { scrap: 8, parts: 4 }, makes: { item: 'vest-heavy' } },
  { id: 'scope', tier: 2, cost: { parts: 3, scrap: 2 }, makes: { item: 'scope' } },
  { id: 'ext-mag', tier: 2, cost: { parts: 2, scrap: 2 }, makes: { item: 'ext-mag' } },
  { id: 'mag-dmr', tier: 2, cost: { scrap: 2, parts: 1 }, makes: { resources: { 'ammo.dmr': 2 } }, limit: 'bench' },
  // Infirmary L2+ (13d table: "craft 1 / up to 3 medkits per run"). The spec gives no cost; see decisions.
  { id: 'medkit', tier: 0, cost: { scrap: 1, parts: 1, rations: 1 }, makes: { resources: { medkit: 1 } }, limit: 'medkit' },
];

export function getRecipe(id: string): RecipeDef | undefined {
  return RECIPES.find((r) => r.id === id);
}
