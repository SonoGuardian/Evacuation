import { describe, expect, it } from 'vitest';
import { applyBaseAction, type BaseAction } from '../src/sim/base/actions';
import { createBase } from '../src/sim/base/base';
import { autoFill, squadOptions, startExpedition } from '../src/sim/base/provision';
import type { BaseState, Settlement } from '../src/sim/base/types';
import { FX_DURATION, FxQueue } from '../src/render/shelter/fxQueue';
import { actionFx, crateStage, departureParams, returnParams } from '../src/ui/base/shelterFxPlan';

const rich = (): BaseState => {
  const b = createBase('fx');
  return { ...b, expansionPoints: 3, stock: { ...b.stock, scrap: 20, parts: 12, rations: 12, intel: 6 } };
};
const act = (b: BaseState, a: BaseAction) => ({ after: applyBaseAction(b, a), a });

describe('shelter feedback mapping (TASK 14f)', () => {
  it('build, upgrade, demolish, expand and craft map to cell events', () => {
    const b0 = rich();
    const build = act(b0, { type: 'Build', moduleId: 'workshop', slot: 1 });
    expect(actionFx(b0, build.after, build.a)).toEqual([{ kind: 'build', cellId: 'c2', moduleId: 'workshop', level: 1, spent: { scrap: 6, parts: 2 } }]);
    const up = act(build.after, { type: 'Upgrade', moduleId: 'storage' });
    expect(actionFx(build.after, up.after, up.a)[0]).toMatchObject({ kind: 'upgrade', cellId: 'c1', level: 2 });
    const craft = act(build.after, { type: 'Craft', recipeId: 'mag-pdw', count: 1 });
    expect(actionFx(build.after, craft.after, craft.a)[0]).toMatchObject({ kind: 'craft', cellId: 'c2' });
    const demo = act(build.after, { type: 'Demolish', moduleId: 'workshop' });
    expect(actionFx(build.after, demo.after, demo.a)).toEqual([{ kind: 'demolish', cellId: 'c2', moduleId: 'workshop', level: 0, spent: {} }]);
    const dig = act(b0, { type: 'ExpandSlots' });
    expect(actionFx(b0, dig.after, dig.a)).toEqual([{ kind: 'expand', cellId: 'c5' }]);
  });

  it('a result applied twice (no change) gives no event', () => {
    const b0 = rich();
    const built = applyBaseAction(b0, { type: 'Build', moduleId: 'workshop', slot: 1 });
    const again = applyBaseAction(built, { type: 'Build', moduleId: 'workshop', slot: 1 });
    expect(again).toBe(built);
    expect(actionFx(built, again, { type: 'Build', moduleId: 'workshop', slot: 1 })).toEqual([]);
  });
});

describe('departure and return (TASK 14e)', () => {
  const started = () => {
    const base = createBase('dep');
    return startExpedition(base, autoFill(base, squadOptions(base, 's')), 's')!;
  };
  const summary = (outcome: Settlement['outcome'], extra: Partial<Settlement> = {}): Settlement => ({
    outcome, banked: { scrap: 14, parts: 4 }, returned: { 'ammo.rifle': 3 }, returnedItems: [], lost: {}, lostItems: [], overflow: {}, rationsSpent: 4, epEarned: outcome === 'won' ? 1 : 0, produced: {}, ...extra,
  });

  it('departure: real squad size, bigger packs when Heavy', () => {
    const { run } = started();
    expect(departureParams(run)).toEqual({ figures: run.roster.length, heavy: false });
    const heavy = { ...run, pack: { ...run.pack, resources: { ...run.pack.resources, scrap: 60 } } };
    expect(departureParams(heavy).heavy).toBe(true);
  });

  it('return: crates by loot stage, group by outcome, outside crates on overflow, EP glow on a win', () => {
    expect(returnParams(summary('won'), 4)).toEqual({ outcome: 'won', group: 4, crates: 2, outside: false, glowNextCell: true });
    expect(returnParams(summary('retreated'), 4)).toMatchObject({ group: 2, glowNextCell: false });
    expect(returnParams(summary('lost'), 0)).toMatchObject({ group: 0, crates: 0 });
    expect(returnParams(summary('won', { overflow: { scrap: 3 } }), 4).outside).toBe(true);
    expect([0, 3, 12, 40].map(crateStage)).toEqual([0, 1, 2, 3]);
  });
});

describe('fx queue (TASK 14e/14f)', () => {
  it('feedback never blocks; a tap skips only departure/return and runs its callback', () => {
    const q = new FxQueue(() => true);
    let done = 0;
    q.push('build', 'b');
    q.push('departure', 'd', { onDone: () => done++ });
    expect(q.blocking()).toBe(true);
    expect(q.skip()).toBe(true);
    expect(done).toBe(1);
    expect(q.blocking()).toBe(false);
    expect(q.items.map((i) => i.kind)).toEqual(['build']);
    expect(q.skip()).toBe(false);
    for (const k of ['build', 'upgrade', 'demolish', 'expand', 'craft', 'tap'] as const) expect(FX_DURATION[k]).toBeLessThanOrEqual(600);
    expect(FX_DURATION.departure).toBeLessThanOrEqual(1500);
  });

  it('same key twice plays once; items finish and call back', () => {
    const q = new FxQueue(() => true);
    let n = 0;
    q.push('upgrade', 'u', { onDone: () => n++ });
    expect(q.push('upgrade', 'u')).toBeNull();
    q.update(FX_DURATION.upgrade + 1);
    expect(q.items).toHaveLength(0);
    expect(n).toBe(1);
  });

  it('reduced motion skips straight to the end state', () => {
    const q = new FxQueue(() => false);
    let done = false;
    const item = q.push('return', 'r', { onDone: () => (done = true) });
    expect(item?.progress).toBe(1);
    expect(done).toBe(true);
    expect(q.items).toHaveLength(0);
  });
});
