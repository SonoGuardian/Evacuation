import { describe, expect, it } from 'vitest';
import { BASE } from '../src/data/base';
import { addToStock, createBase, parseBase } from '../src/sim/base/base';
import { settleRun } from '../src/sim/base/settle';
import { migrateRun } from '../src/sim/run/migrate';
import { createRun } from '../src/sim/run/reducer';
import type { RunState } from '../src/sim/run/types';

const won = (run: RunState): RunState => ({ ...run, phase: 'won' });

describe('shelter state (TASK 13a)', () => {
  it('starts with the 13b values and survives a JSON round trip', () => {
    const base = createBase('b1');
    expect(base.stock).toMatchObject({ scrap: 10, parts: 4, rations: 12, intel: 2, 'ammo.rifle': 12, 'ammo.dmr': 8, 'ammo.pdw': 6, medkit: 3 });
    expect(base.slots).toBe(3);
    expect(base.modules.map((m) => [m.id, m.level, m.slot])).toEqual([['commandPost', 1, 'core'], ['storage', 1, 'core']]);
    expect(parseBase(JSON.parse(JSON.stringify(base)))).toEqual(base);
  });

  it('discards corrupt or mismatched data', () => {
    const base = createBase('b');
    expect(parseBase(null)).toBeNull();
    expect(parseBase({ ...base, version: 2 })).toBeNull();
    expect(parseBase({ ...base, stock: { ...base.stock, scrap: -1 } })).toBeNull();
    expect(parseBase({ ...base, slots: 9 })).toBeNull();
    expect(parseBase({ ...base, modules: [] })).toBeNull();
    expect(parseBase({ ...base, modules: [...base.modules, { id: 'garage', level: 1, slot: 0 }] })).toBeNull();
    expect(BASE.saveKey).toBe('evacuation.base.v1');
  });

  it('stock is capped; the excess is reported as overflow', () => {
    const base = createBase('b');
    const r = addToStock(base, { scrap: 15, intel: 1 });
    expect(r.stock.scrap).toBe(20);
    expect(r.added).toEqual({ scrap: 10, intel: 1 });
    expect(r.overflow).toEqual({ scrap: 5 });
  });

  it('settlement is deterministic and idempotent; a lost run returns nothing', () => {
    const base = createBase('b');
    const run = won(createRun('r'));
    const a = settleRun(base, run)!;
    const b = settleRun(base, run)!;
    expect(a).toEqual(b);
    expect(a.run.settled).toBe(true);
    expect(settleRun(a.base, a.run)).toBeNull();
    expect(a.summary.epEarned).toBe(1);
    expect(a.base.expansionPoints).toBe(1);
    expect(a.summary.returned.medkit).toBe(2);
    expect(settleRun(base, createRun('r'))).toBeNull();
    const lost = settleRun(base, { ...createRun('r'), phase: 'lost' })!;
    expect(lost.base.stock).toEqual(base.stock);
    expect(lost.summary.lost.medkit).toBe(2);
    expect(lost.base.stats.runsLost).toBe(1);
  });

  it('converts an unfinished v3 run: reserve -> pack.resources, armory -> pack.items', () => {
    const v4 = createRun('old');
    const v3 = JSON.parse(JSON.stringify(v4));
    v3.version = 3;
    v3.reserve = { medkit: 1, 'ammo.rifle': 3, 'ammo.dmr': 0, 'ammo.pdw': 1 };
    v3.armory = ['scope'];
    delete v3.pack;
    const m = migrateRun(v3)!;
    expect(m.version).toBe(4);
    expect(m.pack.resources).toMatchObject({ medkit: 1, 'ammo.rifle': 3, 'ammo.pdw': 1, scrap: 0 });
    expect(m.pack.items).toEqual(['scope']);
    expect(m.provisioned).toBeUndefined();
    expect('reserve' in m).toBe(false);
    expect(migrateRun(m)).toEqual(m);
  });
});
