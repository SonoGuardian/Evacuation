import { SIM_CONFIG } from '../../data/sim';
import { isAlive } from '../unit';
import { publicReport } from '../report';
import type { World } from '../world';
import type { MissionLoad, MissionResult } from './types';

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
    ...(world.carryWeight ? { load: missionLoad(world) } : {}),
  };
}

function missionLoad(world: World): MissionLoad {
  const t = world.loadStats.ticks;
  const total = Math.max(1, t[0] + t[1] + t[2] + t[3]);
  const share = (n: number) => Math.round((n / total) * 100) / 100;
  return {
    haulPeakKg: world.loadStats.haulPeakKg,
    lootRefusedKg: Math.round(world.loadStats.lootRefusedKg * 10) / 10,
    encumbrance: { light: share(t[0]), normal: share(t[1]), heavy: share(t[2]), overloaded: share(t[3]) },
  };
}
