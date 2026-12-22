import { RUN } from '../../data/run';
import { STARTING_SQUAD } from '../../data/soldiers';
import { expectedLoot } from '../containers';
import { createWorld } from '../world';
import { missionConfigFor } from './runMap';
import type { MissionSpec } from './types';

export type LootBand = 'low' | 'medium' | 'high';

/**
 * Briefing loot estimate (TASK 8c): the node's map is generated (same seed as the mission) and the
 * expected loot of its containers, by building mix and size, is put in a band. Exact contents stay hidden.
 */
export function lootBand(spec: MissionSpec): LootBand {
  const mission = missionConfigFor(spec);
  const world = createWorld(spec.seed, mission, STARTING_SQUAD);
  const items = expectedLoot(world.containers, mission.lootFill);
  return items >= RUN.lootBands.high ? 'high' : items >= RUN.lootBands.medium ? 'medium' : 'low';
}
