import type { ZombieTypeId } from './zombies';

/** One wave of the final hold: spawned at mission time `atSecond` on map edges. */
export interface WaveConfig {
  atSecond: number;
  spawns: { type: ZombieTypeId; count: number }[];
}

/** Final "hold the evacuation point" mission. Times in seconds, distances in tiles. */
export const FINAL = {
  radius: 3,
  durationSeconds: 150,
  /** Waves spawn on edge tiles at least this far from the zone, outside the squad's vision if possible. */
  waveMinDistance: 14,
  waves: [
    { atSecond: 15, spawns: [{ type: 'walker', count: 6 }] },
    { atSecond: 45, spawns: [{ type: 'walker', count: 8 }, { type: 'runner', count: 1 }] },
    { atSecond: 75, spawns: [{ type: 'walker', count: 10 }, { type: 'runner', count: 2 }] },
    { atSecond: 105, spawns: [{ type: 'walker', count: 12 }, { type: 'runner', count: 3 }] },
  ] satisfies WaveConfig[],
  /** Sleepers placed at start, far from the zone. */
  sleepers: { walker: 3, runner: 0 },
  sleeperMinDistance: 16,
} as const;
