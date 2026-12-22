import { describe, expect, it } from 'vitest';
import { DISTRICT_MISSION } from '../src/data/missions';
import { PRESSURE } from '../src/data/pressure';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { devGiveResource, devOpenDoors, devReinforcements } from '../src/sim/commands';
import { isDoorClosed } from '../src/sim/map';
import { createWorld } from '../src/sim/world';
import { runTicks, testController } from './helpers';

describe('TASK 8 dev tools', () => {
  it('open all doors, give resources and send reinforcements now', () => {
    const w = createWorld(3, DISTRICT_MISSION, STARTING_SQUAD);
    const ctl = testController(w);
    const closed = () => {
      let n = 0;
      for (let y = 0; y < w.map.height; y++) for (let x = 0; x < w.map.width; x++) if (isDoorClosed(w.map, x, y)) n++;
      return n;
    };
    expect(closed()).toBeGreaterThan(0);
    const zombies = w.zombies.length;
    ctl.issue(devOpenDoors());
    ctl.issue(devGiveResource('medkit', 2));
    ctl.issue(devReinforcements());
    runTicks(ctl, 1);
    expect(closed()).toBe(0);
    expect(w.stash.medkit).toBe(2);
    expect(w.pressure?.groups).toBe(1);
    expect(w.zombies.length - zombies).toBeGreaterThanOrEqual(PRESSURE.district.groupSize[0]);
    expect(w.pressure?.nextIn).toBeCloseTo(PRESSURE.district.intervalSeconds, 0);
  });
});
