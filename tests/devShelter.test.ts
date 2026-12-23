import { describe, expect, it } from 'vitest';
import { BASE } from '../src/data/base';
import { buildShelterView } from '../src/ui/base/shelterView';
import { SHELTER_VIEW_FIXTURES } from '../src/ui/dev/shelterViewFixtures';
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

describe('shelter view dev tools (14h)', () => {
  it('DevSetSlots clamps to the start, the max and the highest occupied slot', () => {
    const b = createBase('dev-slots');
    expect(applyDevBaseAction(b, { type: 'DevSetSlots', slots: 99 }).slots).toBe(BASE.maxSlots);
    expect(applyDevBaseAction(b, { type: 'DevSetSlots', slots: 1 }).slots).toBe(BASE.startSlots);
    const wide = applyDevBaseAction(b, { type: 'DevSetSlots', slots: 6 });
    const used = { ...wide, modules: [...wide.modules, { id: 'workshop' as const, level: 1, slot: 6 }] };
    expect(applyDevBaseAction(used, { type: 'DevSetSlots', slots: 4 }).slots).toBe(6);
  });

  it('every view fixture builds a valid base and shelter view', () => {
    for (const [name, make] of Object.entries(SHELTER_VIEW_FIXTURES)) {
      const f = make();
      const view = buildShelterView(f.base, { newlyBuilt: [], draftSeenAt: null, time: f.time, weather: f.weather });
      expect(view.cells.length, name).toBe(9);
      expect(view.surface.time, name).toBe(f.time);
    }
    const full = SHELTER_VIEW_FIXTURES.full().base;
    expect(full.slots).toBe(BASE.maxSlots);
    expect(full.modules.every((m) => m.level === 3)).toBe(true);
    expect(buildShelterView(SHELTER_VIEW_FIXTURES.locked().base, { newlyBuilt: [], draftSeenAt: null }).expansion?.canAfford).toBe(true);
  });
});
