import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { SIM_CONFIG } from '../src/data/sim';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { createBase } from '../src/sim/base/base';
import { applyDevBaseAction } from '../src/sim/base/dev';
import { stockCaps } from '../src/sim/base/effects';
import { devFillHaul, devSetLoad } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { haulCapacity, loadFraction } from '../src/sim/load';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { createWorld } from '../src/sim/world';

function shelterCtl(): SimController {
  const run = createRun('dev-13h');
  return new SimController(createWorld(5, FIRST_MISSION, STARTING_SQUAD, { roster: run.roster, medkits: run.pack.resources.medkit, shelter: true, packKg: 0 }), SIM_CONFIG);
}

describe('TASK 13h dev tools', () => {
  it('fill haul leaves less than one scrap of room', () => {
    const ctl = shelterCtl();
    ctl.issue(devFillHaul());
    ctl.tick();
    expect(ctl.world.stash.scrap).toBeGreaterThan(0);
    expect(haulCapacity(ctl.world)).toBeLessThan(2);
  });

  it('set load reaches the asked fraction', () => {
    const ctl = shelterCtl();
    ctl.issue(devSetLoad(0.95));
    ctl.tick();
    expect(loadFraction(ctl.world)).toBeCloseTo(0.95, 2);
  });

  it('stock, EP and win-run actions', () => {
    const b = createBase('dev');
    const full = applyDevBaseAction(b, { type: 'DevSetStock', fill: 'full' });
    expect(full.stock).toEqual(stockCaps(b));
    expect(Object.values(applyDevBaseAction(b, { type: 'DevSetStock', fill: 'empty' }).stock).every((n) => n === 0)).toBe(true);
    expect(applyDevBaseAction(b, { type: 'DevAddEp', amount: 1 }).expansionPoints).toBe(b.expansionPoints + 1);
    expect(applyRunAction(createRun('w'), { type: 'DevWinRun' }).phase).toBe('won');
  });
});
