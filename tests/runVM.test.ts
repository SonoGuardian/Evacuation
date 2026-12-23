import { describe, expect, it } from 'vitest';
import { RUN_FIXTURES } from '../src/ui/dev/runFixtures';
import { briefingWarnings, journey, resourceCurves, runEndVM, runHistory, squadChanges, squadSummary } from '../src/ui/viewmodels/runVM';

describe('run view-models', () => {
  const won = RUN_FIXTURES['runEnd-won']();
  const lost = RUN_FIXTURES['runEnd-lost']();

  it('journey lists visited nodes in order with outcomes; the loss is marked', () => {
    const j = journey(won);
    expect(j.length).toBe(6);
    expect(j.map((s) => s.layer)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(j.at(-1)?.kind).toBe('final');
    expect(j.every((s) => s.outcome === 'success')).toBe(true);
    const jl = journey(lost);
    expect(jl.at(-1)?.outcome).toBe('failed');
  });

  it('resource curves: one point per mission start plus the end of the last one', () => {
    const c = resourceCurves(lost);
    const missions = lost.log.filter((e) => e.type === 'mission').length;
    expect(c.length).toBe(missions + 1);
    expect(c[0]).toEqual({ index: 0, hp: 1, ammo: 1 });
    expect(c.every((p) => p.hp >= 0 && p.hp <= 1 && p.ammo >= 0 && p.ammo <= 1)).toBe(true);
  });

  it('run end headline and memorial', () => {
    const w = runEndVM(won);
    expect(w.headline).toBe('Evacuated');
    expect(w.fallen.length).toBe(1);
    expect(w.fallen[0].where).toMatch(/^Died at Layer \d, /);
    const l = runEndVM(lost);
    expect(l.headline).toMatch(/^Squad lost at Layer \d, /);
    expect(l.survivors).toEqual([]);
    expect(l.summary).toMatch(/^\d missions? cleared, \d soldiers? lost, \d+:\d\d in the field\.$/);
  });

  it('history: newest first, depth and date; old bare logs have no date', () => {
    const h = runHistory([{ endedAt: null, log: lost.log }, { endedAt: '2026-12-21T18:00:00.000Z', log: won.log }]);
    expect(h[0]).toMatchObject({ outcome: 'Evacuated', date: '2026-12-21', seed: 'fixture' });
    expect(h[0].line).toBe('Evacuated, layer 6 of 6');
    expect(h[1].date).toBe('');
    expect(h[1].outcome).toBe('Lost');
  });

  it('summary strip and changes since the last screen', () => {
    const before = RUN_FIXTURES.briefing();
    const after = RUN_FIXTURES.runMap();
    const s = squadSummary(after);
    expect(s.alive).toBe(4);
    expect(s.hpPct).toBeGreaterThan(0);
    const ch = squadChanges(before, after);
    expect(Object.values(ch.soldiers).flat().every((x) => /^[+-]\d+ HP$/.test(x))).toBe(true);
    expect(squadChanges(null, after)).toEqual({ soldiers: {}, reserve: [] });
  });

  it('briefing warnings speak plainly about short magazines', () => {
    const run = RUN_FIXTURES.camp();
    const starved = { ...run, pack: { ...run.pack, resources: { ...run.pack.resources, 'ammo.rifle': 0, 'ammo.dmr': 0, 'ammo.pdw': 0 } } };
    const w = briefingWarnings(starved);
    expect(w.some((x) => /^\w+ \(\w+\) starts with \d of \d magazines\.$/.test(x))).toBe(true);
  });
});
