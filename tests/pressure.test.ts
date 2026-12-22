import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION, BLOCK_CLEAR_MISSION } from '../src/data/missions';
import { PRESSURE } from '../src/data/pressure';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { emitNoise } from '../src/sim/noise';
import { nextReinforcementIn } from '../src/sim/pressure';
import { stepWorld } from '../src/sim/step';
import { SIM_CONFIG } from '../src/data/sim';
import { tileCenter, tileOf } from '../src/sim/types';
import { squadSees } from '../src/sim/visibility';
import { type World, createWorld, snapshot } from '../src/sim/world';

const DT = 1 / SIM_CONFIG.ticksPerSecond;

/** Run the sim, holding the squad still, recording each new zombie's spawn tick and tile. */
function runFor(world: World, seconds: number) {
  const before = new Set(world.zombies.map((z) => z.id));
  const arrivals: { tick: number; id: number; x: number; y: number; seen: boolean }[] = [];
  const ticks = Math.round(seconds / DT);
  for (let i = 0; i < ticks && !world.outcome; i++) {
    stepWorld(world, DT);
    for (const z of world.zombies) {
      if (before.has(z.id)) continue;
      before.add(z.id);
      arrivals.push({ tick: world.tick, id: z.id, ...tileOf(z.pos), seen: squadSees(world, z.pos) });
    }
  }
  return arrivals;
}

describe('reinforcement pressure', () => {
  it('sends the first group at startSeconds, then every interval', () => {
    const w = createWorld(3, FIRST_MISSION, STARTING_SQUAD);
    for (const z of w.zombies) z.hp = 0; // nothing else on the map
    const arrivals = runFor(w, PRESSURE.block.startSeconds + PRESSURE.block.intervalSeconds + 1);
    const ticks = [...new Set(arrivals.map((a) => a.tick))];
    expect(ticks.length).toBe(2);
    expect(ticks[0] * DT).toBeCloseTo(PRESSURE.block.startSeconds, 0);
    expect((ticks[1] - ticks[0]) * DT).toBeCloseTo(PRESSURE.block.intervalSeconds, 0);
    expect(w.pressure?.groups).toBe(2);
    for (const t of ticks) {
      const n = arrivals.filter((a) => a.tick === t).length;
      expect(n).toBeGreaterThanOrEqual(PRESSURE.block.groupSize[0]);
      expect(n).toBeLessThanOrEqual(PRESSURE.block.groupSize[1]);
    }
  });

  it('spawns out of squad vision, away from the squad, and is deterministic', () => {
    const run = (seed: number) => {
      const w = createWorld(seed, DISTRICT_MISSION, STARTING_SQUAD);
      for (const z of w.zombies) z.hp = 0;
      return { arrivals: runFor(w, 200), snap: snapshot(w), w };
    };
    for (const seed of [1, 2, 5, 9]) {
      const a = run(seed);
      const b = run(seed);
      expect(a.snap).toBe(b.snap);
      expect(a.arrivals.length).toBeGreaterThan(0);
      for (const z of a.arrivals) expect(z.seen).toBe(false);
    }
  });

  it('stops at maxTotal', () => {
    const w = createWorld(4, DISTRICT_MISSION, STARTING_SQUAD);
    for (const z of w.zombies) z.hp = 0;
    const arrivals = runFor(w, 20 * 60);
    expect(arrivals.length).toBe(PRESSURE.district.maxTotal);
    expect(nextReinforcementIn(w.pressure)).toBeNull();
  });

  it('heads for the last gunshot', () => {
    const w = createWorld(6, FIRST_MISSION, STARTING_SQUAD);
    for (const z of w.zombies) z.hp = 0;
    const shot = tileCenter(w.map.spawn);
    emitNoise(w, shot, 1);
    const arrivals = runFor(w, PRESSURE.block.startSeconds + 0.5);
    expect(arrivals.length).toBeGreaterThan(0);
    for (const a of arrivals) {
      const z = w.zombies.find((zz) => zz.id === a.id)!;
      expect(z.investigate).toEqual(tileOf(shot));
    }
  });

  it('pressure: null disables it', () => {
    const w = createWorld(3, BLOCK_CLEAR_MISSION, STARTING_SQUAD);
    expect(w.pressure).toBeNull();
    const n = w.zombies.length;
    runFor(w, 5);
    expect(w.zombies.length).toBe(n);
  });
});
