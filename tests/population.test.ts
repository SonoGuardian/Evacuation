import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION, FIRST_MISSION, densityBand } from '../src/data/missions';
import { OBJECTIVE_PLACEMENT } from '../src/data/objectives';
import { POPULATION } from '../src/data/population';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { getZombieDef } from '../src/data/zombies';
import { emitNoise } from '../src/sim/noise';
import { hasQuietRoute, routeStops } from '../src/sim/quietRoute';
import { missionConfigFor } from '../src/sim/run/runMap';
import { type Vec2, tileOf } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const TPS = SIM_CONFIG.ticksPerSecond;
const c = (x: number, y: number): Vec2 => ({ x: x + 0.5, y: y + 0.5 });
const OPEN = Array.from({ length: 7 }, () => '....................');
const wake = getZombieDef('walker').wakeRadius;

function sleeperWorld(soldierAt: Vec2, gait: 'walk' | 'sneak' = 'walk', rows = OPEN) {
  const u = makeSoldier(1, soldierAt, { gait, fireMode: 'hold' });
  const z = makeZombie(100, c(10, 3), { idle: 'sleeping' });
  const w = testWorld(rows, [u], [z]);
  return { w, z, ctl: testController(w) };
}

describe('sleepers', () => {
  it('do not notice a soldier in plain sight outside wakeRadius', () => {
    const { z, ctl } = sleeperWorld(c(10 - wake - 1.2, 3), 'sneak');
    runTicks(ctl, 2 * TPS);
    expect(z.idle).toBe('sleeping');
    expect(z.targetId).toBeNull();
  });

  it('wake when a soldier comes within wakeRadius, even through a wall', () => {
    const rows = OPEN.map((r) => r.slice(0, 9) + '#' + r.slice(10));
    const { z, ctl } = sleeperWorld(c(8, 3), 'walk', rows);
    z.pos = c(10, 3);
    runTicks(ctl, 2);
    expect(z.idle).toBe('standing');
  });

  it('sneaking halves the wake radius', () => {
    const d = wake * 0.75; // inside the walking radius, outside the sneaking one
    const sneak = sleeperWorld(c(10 - d, 3), 'sneak');
    sneak.ctl.tick();
    expect(sneak.z.idle).toBe('sleeping');
    expect(wake * POPULATION.sneakWakeFactor).toBeLessThan(d);
  });

  it('wake on a noise they can hear and go to it', () => {
    const { w, z, ctl } = sleeperWorld(c(0, 0), 'sneak');
    emitNoise(w, c(14, 3), 6);
    runTicks(ctl, 2);
    expect(z.idle).toBe('standing');
    expect(z.investigate).toEqual({ x: 14, y: 3 });
  });
});

describe('wanderers', () => {
  function wanderWorld() {
    const w = createWorld(21, DISTRICT_MISSION, STARTING_SQUAD);
    const z = w.zombies.find((q) => q.idle === 'wandering' && q.patrol);
    return { w, z: z!, ctl: testController(w) };
  }

  it('exist on the larger maps, within the cap, with a looped patrol', () => {
    const { w, z } = wanderWorld();
    const count = w.zombies.filter((q) => q.idle === 'wandering').length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(POPULATION.maxWanderers);
    expect(z.patrol!.waypoints.length).toBeGreaterThanOrEqual(2);
    expect(z.patrol!.legs.length).toBe(z.patrol!.waypoints.length);
  });

  it('walk their waypoints deterministically', () => {
    const track = () => {
      const { w, z, ctl } = wanderWorld();
      for (const u of w.units) u.pos = c(0, 0); // out of the way
      const seen: string[] = [];
      for (let i = 0; i < 40 * TPS; i++) {
        ctl.tick();
        const t = tileOf(z.pos);
        if (z.patrol!.waypoints.some((p) => p.x === t.x && p.y === t.y)) seen.push(`${t.x},${t.y}`);
      }
      return { seen: [...new Set(seen)], pos: z.pos };
    };
    const a = track();
    expect(a.seen.length).toBeGreaterThanOrEqual(2);
    expect(track()).toEqual(a);
  });

  it('give up a lost target, wait giveUpSeconds, then return to the patrol', () => {
    const { w, z, ctl } = wanderWorld();
    z.investigate = tileOf(z.pos); // pretend it just checked a noise here
    ctl.tick();
    expect(z.investigate).toBeNull();
    expect(z.resumeIn).toBeGreaterThan(getZombieDef(z.type).giveUpSeconds - 0.2);
    const at = { ...z.pos };
    runTicks(ctl, (getZombieDef(z.type).giveUpSeconds - 1) * TPS);
    expect(z.pos).toEqual(at);
    runTicks(ctl, 6 * TPS);
    expect(z.pos).not.toEqual(at);
    expect(w.outcome).toBeNull();
  });
});

describe('population counts', () => {
  it('scale with map size (density) and the run tier factor', () => {
    const count = (m: typeof FIRST_MISSION, seed: number) => createWorld(seed, m, STARTING_SQUAD).zombies.length;
    const block = [1, 2, 3, 4, 5].map((s) => count(FIRST_MISSION, s));
    const district = [1, 2, 3, 4, 5].map((s) => count(DISTRICT_MISSION, s));
    expect(Math.min(...district)).toBeGreaterThan(Math.max(...block));
    const [lo, hi] = densityBand(DISTRICT_MISSION.map, 'walker');
    expect(hi).toBeGreaterThan(lo);
    expect(lo).toBeGreaterThan(densityBand(FIRST_MISSION.map, 'walker')[1]);
    const easy = missionConfigFor({ template: 'district', objective: 'collect', zombieBand: [10, 12], runners: 2, seed: 4 });
    const hard = missionConfigFor({ template: 'district', objective: 'collect', zombieBand: [30, 34], runners: 6, seed: 4 });
    expect(createWorld(4, hard, STARTING_SQUAD).zombies.length).toBeGreaterThan(createWorld(4, easy, STARTING_SQUAD).zombies.length);
  });

  it('put sleepers in buildings and some zombies outdoors', () => {
    const w = createWorld(6, DISTRICT_MISSION, STARTING_SQUAD);
    const inside = w.zombies.filter((z) => w.map.buildingId[tileOf(z.pos).y * w.map.width + tileOf(z.pos).x] >= 0);
    expect(inside.some((z) => z.idle === 'sleeping')).toBe(true);
    expect(w.zombies.length - inside.length).toBeGreaterThan(0);
  });
});

describe('quiet route with populations', () => {
  for (const mission of [FIRST_MISSION, DISTRICT_MISSION]) {
    it(`${mission.id}: exists on 50 seeds (clear of zombies, patrol lines and wake radii)`, () => {
      const missing: number[] = [];
      for (let seed = 1; seed <= 50; seed++) {
        const w = createWorld(seed, mission, STARTING_SQUAD);
        if (!hasQuietRoute(w, routeStops(w), OBJECTIVE_PLACEMENT.quietClearance - 1)) missing.push(seed);
      }
      expect(missing).toEqual([]);
    }, 30_000);
  }
});
