import { SIM_CONFIG } from '../../data/sim';
import { isAlive } from '../unit';
import { publicReport } from '../report';
import type { World } from '../world';
import type { MissionResult } from './types';

/** Summarize a finished (or abandoned) mission for the run layer. Pure: reads the world only. */
export function extractMissionResult(world: World): MissionResult {
  const s = world.stats;
  const success = world.outcome === 'cleared' || world.outcome === 'extracted';
  return {
    outcome: success ? 'success' : 'failed',
    durationSeconds: Math.round((world.tick / SIM_CONFIG.ticksPerSecond) * 10) / 10,
    stats: { shots: s.shotsFired, hits: s.hits, kills: s.kills, damageTaken: s.damageTaken, roundsSpent: s.roundsSpent },
    survivors: world.units.filter(isAlive).map((u) => ({
      id: u.id,
      hp: u.hp,
      // A reload in progress has not used its magazine yet (spareMags drops when it finishes).
      ammo: { loaded: u.ammo, spare: u.spareMags },
      kills: u.kills,
    })),
    itemRecovered: s.itemRecovered,
    medkitsLeft: world.medkits,
    stash: { ...world.stash },
    foundItems: Object.values(world.found).reduce((a, b) => a + b, 0) + world.foundGear.length,
    gear: [...world.foundGear],
    report: publicReport(world.report),
  };
}
