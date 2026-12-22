import { RUN } from '../../data/run';
import { STARTING_SQUAD } from '../../data/soldiers';
import { expectedLoot } from '../containers';
import { createWorld } from '../world';
import { missionConfigFor } from './runMap';
import type { MissionSpec } from './types';

export type LootBand = 'low' | 'medium' | 'high';

/** What the briefing can tell about a mission's map without giving away contents (TASK 8c / 8h). */
export interface BriefingIntel {
  loot: LootBand;
  /** Blueprint ids present on the map, most common first (ties by id). */
  buildings: string[];
}

const cache = new Map<string, BriefingIntel>();

/**
 * The node's map is generated (same seed as the mission): the expected loot of its containers is put
 * in a band and the building types are listed (the map size band is the node's area label). Exact contents stay hidden.
 */
export function briefingIntel(spec: MissionSpec): BriefingIntel {
  const key = `${spec.template}:${spec.objective}:${spec.seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const mission = missionConfigFor(spec);
  const world = createWorld(spec.seed, mission, STARTING_SQUAD);
  const items = expectedLoot(world.containers, mission.lootFill);
  const counts = new Map<string, number>();
  for (const b of world.map.buildings) counts.set(b.type, (counts.get(b.type) ?? 0) + 1);
  const intel: BriefingIntel = {
    loot: items >= RUN.lootBands.high ? 'high' : items >= RUN.lootBands.medium ? 'medium' : 'low',
    buildings: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id),
  };
  if (cache.size > 32) cache.clear();
  cache.set(key, intel);
  return intel;
}

export function lootBand(spec: MissionSpec): LootBand {
  return briefingIntel(spec).loot;
}
