import { describe, expect, it } from 'vitest';
import { FINAL } from '../src/data/finalMission';
import { FINAL_MISSION } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { devTeleport } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { holdStalled } from '../src/sim/holdObjective';
import { createWorld, snapshot } from '../src/sim/world';

const TPS = SIM_CONFIG.ticksPerSecond;
const final = (seed = 5) => new SimController(createWorld(seed, FINAL_MISSION, STARTING_SQUAD), SIM_CONFIG);
const holdFire = (ctl: SimController) => ctl.world.units.forEach((u) => (u.fireMode = 'hold'));

describe('final: hold the evacuation point', () => {
  it('the squad starts in the zone at the map center', () => {
    const w = final().world;
    const zone = w.objective.zone!;
    expect(Math.abs(zone.x - w.map.width / 2)).toBeLessThan(6);
    expect(Math.abs(zone.y - w.map.height / 2)).toBeLessThan(6);
    expect(holdStalled(w)).toBe(false);
  });

  it('the timer runs in the zone and stalls with nobody in it', () => {
    const ctl = final();
    for (let i = 0; i < TPS * 5; i++) ctl.tick();
    expect(ctl.world.objective.holdTimer).toBeCloseTo(5, 5);
    ctl.issue(devTeleport(ctl.world.units.map((u) => u.id), { x: 1, y: 1 }));
    for (let i = 0; i < TPS * 3; i++) ctl.tick();
    expect(holdStalled(ctl.world)).toBe(true);
    expect(ctl.world.objective.holdTimer).toBeCloseTo(5, 5); // the teleport applies before that tick's step
  });

  it('succeeds when the countdown ends with someone alive', () => {
    const ctl = final();
    ctl.world.units.forEach((u) => (u.hp = u.maxHp = 1e6));
    for (let i = 0; i < TPS * (FINAL.durationSeconds + 2) && !ctl.world.outcome; i++) ctl.tick();
    expect(ctl.world.outcome).toBe('extracted');
    expect(ctl.world.tick).toBe(TPS * FINAL.durationSeconds);
  });

  it('waves spawn deterministically, on schedule, and head for the zone', () => {
    const run = () => {
      const ctl = final(9);
      holdFire(ctl);
      const start = ctl.world.zombies.length;
      for (let i = 0; i < TPS * FINAL.waves[0].atSecond; i++) ctl.tick();
      const spawned = ctl.world.zombies.slice(start);
      return { ctl, spawned, snap: snapshot(ctl.world) };
    };
    const a = run();
    expect(a.snap).toBe(run().snap);
    expect(a.spawned).toHaveLength(FINAL.waves[0].spawns.reduce((n, s) => n + s.count, 0));
    const zone = a.ctl.world.objective.zone!;
    for (const z of a.spawned) {
      expect(Math.hypot(z.pos.x - zone.x, z.pos.y - zone.y)).toBeGreaterThanOrEqual(FINAL.waveMinDistance - 1);
      expect(z.investigate).toEqual(zone);
      expect(z.path.at(-1)).toEqual(zone);
    }
  });
});
