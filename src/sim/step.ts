import { stepLoad } from './haul';
import { stepExploreReport } from './reportExplore';
import { stepPressure } from './pressure';
import { addTimeline, stepReport } from './report';
import { COMBAT } from '../data/combat';
import { stepDoors } from './doors';
import { stepFacing } from './facing';
import { stepEvents } from './events';
import { stepFieldMedic } from './fieldMedic';
import { stepMovement } from './movement';
import { zombieSpeed } from './patrol';
import { carriedCount, stepObjective } from './objective';
import { stepSearch } from './search';
import { stepExplore } from './explore';
import { stepSoldierMovement } from './soldierMove';
import { stepSoldierCombat } from './soldierAi';
import { isAlive } from './unit';
import type { MissionOutcome, World } from './world';
import { stepZombie } from './zombieAi';

/**
 * Advance the world by exactly one fixed tick. Order matters for determinism:
 * zombies decide, soldiers shoot, then everyone moves.
 */
export function stepWorld(world: World, dt: number): void {
  for (const z of world.zombies) if (isAlive(z)) stepZombie(world, z, dt);
  for (const u of world.units) if (isAlive(u)) stepSoldierCombat(world, u, dt);
  for (const z of world.zombies) if (isAlive(z)) stepMovement(z, dt, zombieSpeed(z));
  for (const u of world.units) if (isAlive(u)) stepSoldierMovement(world, u, dt);
  for (const u of world.units) if (isAlive(u)) stepFieldMedic(world, u, dt);
  for (const u of world.units) if (isAlive(u)) stepSearch(world, u, dt);
  stepFacing(world);
  stepDoors(world);
  stepExplore(world);
  const keepShots = Math.round(COMBAT.shotLogSeconds / dt);
  const keepNoise = Math.round(COMBAT.noiseLogSeconds / dt);
  world.shots = world.shots.filter((s) => world.tick - s.tick < keepShots);
  world.noises = world.noises.filter((n) => world.tick - n.tick < keepNoise);
  stepObjective(world, dt);
  stepPressure(world, dt);
  stepLoad(world);
  stepEvents(world);
  const ended = world.outcome;
  world.outcome = checkOutcome(world);
  stepExploreReport(world);
  stepReport(world);
  if (!ended && world.outcome) addTimeline(world, { kind: OUTCOME_MILESTONE[world.outcome] });
  if (world.outcome === 'extracted' && world.objective.need > 0 && carriedCount(world.objective) >= world.objective.need) world.stats.itemRecovered = true;
  if (!ended && world.outcome === 'extracted') creditCarriers(world);
  world.tick++;
}

/** Who carried objective items out (TASK 11d XP). */
function creditCarriers(world: World): void {
  for (const item of world.objective.items) {
    const us = item.carriedBy === null ? undefined : world.report.unitStats[item.carriedBy];
    if (us) us.carried = (us.carried ?? 0) + 1;
  }
}

const OUTCOME_MILESTONE = { extracted: 'Extraction', cleared: 'AreaClear', failed: 'SquadLost' } as const;

/**
 * Squad dead = failed (checked first, so dying on the extraction tick still loses);
 * then objective complete = cleared (clear) or extracted (reach/retrieve). Empty clear missions never end.
 */
export function checkOutcome(world: World): MissionOutcome | null {
  if (world.outcome) return world.outcome;
  if (world.units.length > 0 && !world.units.some(isAlive)) return 'failed';
  if (world.objective.complete) return world.objective.type === 'clear' ? 'cleared' : 'extracted';
  return null;
}
