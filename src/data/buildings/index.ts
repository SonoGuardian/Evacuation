/** Every building type (TASK 8b). Adding a building = a new file + one line here. */
import { HOUSE } from './house';
import { SHOP } from './shop';
import { GASSTATION } from './gasstation';
import { APARTMENTS } from './apartments';
import { SUPERMARKET } from './supermarket';
import { CLINIC } from './clinic';
import { POLICE } from './police';
import { WAREHOUSE } from './warehouse';
import { SCHOOL } from './school';
import { PARKING } from './parking';
import type { Blueprint } from './types';

export const BLUEPRINTS: readonly Blueprint[] = [HOUSE, SHOP, GASSTATION, APARTMENTS, SUPERMARKET, CLINIC, POLICE, WAREHOUSE, SCHOOL, PARKING];

export function getBlueprint(id: string): Blueprint {
  const bp = BLUEPRINTS.find((b) => b.id === id);
  if (!bp) throw new Error(`Unknown blueprint: ${id}`);
  return bp;
}

export type { Blueprint, SpawnRule, TileSpec } from './types';
