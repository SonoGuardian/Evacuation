import { describe, expect, it } from 'vitest';
import { READINESS } from '../src/data/briefing';
import { createBase } from '../src/sim/base/base';
import { autoFill, squadOptions, startExpedition } from '../src/sim/base/provision';
import type { SoldierState } from '../src/sim/run/types';
import { FIX_TARGETS, type ReadinessInput, blocks, briefingInput, buildReadiness, prepareInput } from '../src/ui/viewmodels/readinessVM';

const base = createBase('ready');
const squad = squadOptions(base, 'r');

function input(over: Partial<ReadinessInput> = {}): ReadinessInput {
  return { context: 'briefing', soldiers: squad, spareMags: squad.map(() => 3), medkits: 2, kg: 10, cap: 100, hungry: 0, ...over };
}
const ids = (x: ReadinessInput) => buildReadiness(x).map((i) => `${i.level}:${i.id}`);

describe('readiness rules (15f)', () => {
  it.each([
    ['all fine', input(), []],
    ['overloaded is an error and blocks', input({ kg: 120 }), ['error:overloaded']],
    ['heavy is info with numbers', input({ kg: 95 }), ['info:heavy']],
    ['no medic', input({ soldiers: squad.filter((s) => s.role !== 'medic') }), ['warning:noMedic']],
    ['no medkits', input({ medkits: 0 }), ['warning:noMedkits']],
    ['low spare ammo', input({ spareMags: squad.map((_, i) => (i === 0 ? READINESS.lowSpareMagsPerSoldier - 1 : 3)) }), ['warning:lowAmmo']],
    ['wounded', input({ soldiers: squad.map((s, i) => (i === 0 ? { ...s, hp: 1 } : s)) as SoldierState[] }), ['warning:wounded']],
    ['hungry', input({ hungry: 2 }), ['info:hungry']],
  ])('%s', (_, x, want) => {
    expect(ids(x)).toEqual(want);
  });

  it('errors come first; only errors block', () => {
    const items = buildReadiness(input({ kg: 130, medkits: 0, hungry: 1 }));
    expect(items.map((i) => i.level)).toEqual(['error', 'warning', 'info']);
    expect(blocks(items)).toBe(true);
    expect(blocks(buildReadiness(input({ medkits: 0, hungry: 1 })))).toBe(false);
    expect(buildReadiness(input({ kg: 95 }))[0].text).toMatch(/\d+% slower, footsteps \d+% louder/);
  });

  it('shelter notes appear only in Prepare: upgrades, storage near cap, unequipped armory', () => {
    const b = { ...base, stock: { ...base.stock, scrap: 40, parts: 20, rations: 999 }, armory: ['scope' as const] };
    const plan = autoFill(b, squad);
    const p = buildReadiness(prepareInput(b, plan)).map((i) => i.id);
    expect(p).toEqual(expect.arrayContaining(['upgrades', 'storageNearCap', 'newGear']));
    expect(buildReadiness({ ...prepareInput(b, plan), context: 'briefing' }).some((i) => i.id === 'upgrades')).toBe(false);
  });

  it('briefing counts the top-up from the pack and every Fix target exists', () => {
    const plan = autoFill(base, squad);
    const run = startExpedition(base, plan, 'r')!.run;
    const x = briefingInput(run);
    expect(x.context).toBe('briefing');
    expect(x.soldiers.length).toBe(run.roster.length);
    for (const it of buildReadiness(input({ kg: 130, medkits: 0, soldiers: squad.filter((s) => s.role !== 'medic'), hungry: 1 }))) {
      if (it.fix) expect(FIX_TARGETS).toContain(it.fix);
    }
  });
});

describe('QoL helpers (15f)', () => {
  it('screen memory falls back when nothing valid is stored; feedback never throws without a device', async () => {
    const { recall } = await import('../src/ui/settings');
    const { invFeedback } = await import('../src/ui/inventory/feedback');
    expect(recall('storage.filter', ['all', 'ammo'] as const, 'all')).toBe('all');
    expect(() => invFeedback('placed')).not.toThrow();
  });
});
