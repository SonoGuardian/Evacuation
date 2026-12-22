import { describe, expect, it } from 'vitest';
import { BARK_RULES, BARKS, EVENT_BARKS } from '../src/data/barks';
import { BARK_EVENT_TYPES, EVENT_TYPES } from '../src/data/events';
import { t } from '../src/i18n/en';
import type { GameEvent } from '../src/sim/events';
import { BarkDirector } from '../src/ui/barks/barkDirector';
import { type BarkContext, type BarkSoldier, selectBark } from '../src/ui/barks/selectBark';

const TPS = 20;
const sol = (id: number, over: Partial<BarkSoldier> = {}): BarkSoldier => ({ id, callsign: `S${id}`, alive: true, x: id, y: 0, ...over });
const squad = [sol(1), sol(2), sol(3), sol(4)];
let seq = 0;
const ev = (type: GameEvent['type'], tick: number, unitId?: number, params?: GameEvent['params']): GameEvent => ({ seq: seq++, tick, type, unitId, params });
const ctx = (over: Partial<BarkContext> = {}): BarkContext => ({ tick: 100, ticksPerSecond: TPS, setting: 'all', soldiers: squad, lastBark: new Map(), lastKind: new Map(), ...over });
const T0 = 5 * TPS;

describe('bark selection (TASK 12b)', () => {
  it('every event kind has a bark or is silent; every key exists in en.ts', () => {
    for (const type of [...EVENT_TYPES, ...BARK_EVENT_TYPES]) expect(EVENT_BARKS[type], type).toBeDefined();
    for (const def of Object.values(BARKS)) for (const key of def.keys) expect(t.barks.lines[key], key).toBeTruthy();
  });

  it('settings filter: off, important, all', () => {
    const reload = ev('ReloadStart', T0, 1);
    expect(selectBark(reload, ctx({ setting: 'all' }))?.text).toMatch(/Reloading|Changing/);
    expect(selectBark(reload, ctx({ setting: 'important' }))).toBeNull();
    expect(selectBark(ev('SoldierHit', T0, 1), ctx({ setting: 'important' }))).not.toBeNull();
    expect(selectBark(ev('SoldierHit', T0, 1), ctx({ setting: 'off' }))).toBeNull();
  });

  it('quiet first 3 seconds', () => {
    expect(selectBark(ev('SoldierHit', BARK_RULES.quietStartSeconds * TPS - 1, 1), ctx())).toBeNull();
    expect(selectBark(ev('SoldierHit', BARK_RULES.quietStartSeconds * TPS, 1), ctx())).not.toBeNull();
  });

  it('cooldown per soldier (high priority ignores it) and same-kind repeat', () => {
    const lastBark = new Map([[1, T0 - 10]]);
    expect(selectBark(ev('ReloadStart', T0, 1), ctx({ lastBark }))).toBeNull();
    expect(selectBark(ev('SoldierHit', T0, 1), ctx({ lastBark }))).not.toBeNull();
    const lastKind = new Map([['1|SoldierHit', T0 - 5 * TPS]]);
    expect(selectBark(ev('SoldierHit', T0, 1), ctx({ lastKind }))).toBeNull();
    expect(selectBark(ev('SoldierHit', T0 + 6 * TPS, 1), ctx({ lastKind }))).not.toBeNull();
  });

  it('dead soldiers are silent; a death is called by the nearest living soldier in range', () => {
    const soldiers = [sol(1, { alive: false, x: 0 }), sol(2, { x: 3 }), sol(3, { x: 1 }), sol(4, { x: 20 })];
    expect(selectBark(ev('ReloadStart', T0, 1), ctx({ soldiers }))).toBeNull();
    expect(selectBark(ev('SoldierDown', T0, 1, { victimId: 1 }), ctx({ soldiers }))).toMatchObject({ unitId: 3, text: expect.stringMatching(/Man down|lost one/) });
    const alone = [sol(1, { alive: false, x: 0 }), sol(4, { x: 20 })];
    expect(selectBark(ev('SoldierDown', T0, 1, { victimId: 1 }), ctx({ soldiers: alone }))).toBeNull();
  });

  it('contact names the compass direction; variants are deterministic', () => {
    const e = ev('Contact', T0, 2, { bearing: 'NE' });
    const a = selectBark(e, ctx())!;
    expect(a.text).toMatch(/north-east/);
    expect(selectBark({ ...e }, ctx())!.key).toBe(a.key);
    const keys = new Set(Array.from({ length: 40 }, (_, i) => selectBark(ev('Contact', T0 + i, 2, { bearing: 'S' }), ctx())!.key));
    expect(keys.size).toBeGreaterThan(1);
  });

  it('director: at most 2 bubbles, higher priority replaces the lowest, bubbles expire by ticks', () => {
    const d = new BarkDirector(TPS);
    const events = [ev('ReloadStart', T0, 1), ev('CommandApplied', T0, 2, { kind: 'move' }), ev('SoldierHit', T0, 3)];
    const shown = d.update(events, T0, squad, 'all');
    expect(shown).toHaveLength(2);
    expect(shown.map((b) => b.kind).sort()).toEqual(['ReloadStart', 'SoldierHit']);
    expect(d.update([], T0 + Math.round(BARK_RULES.showSeconds * TPS), squad, 'all')).toHaveLength(0);
    expect(d.takeLogged().map((l) => l.kind)).toEqual(['SoldierHit']);
  });

  it('director: more than 3 candidates in a second keeps only the top ones', () => {
    const d = new BarkDirector(TPS);
    const t1 = T0 + 1;
    const burst = [ev('CommandApplied', t1, 1, { kind: 'move' }), ev('CommandApplied', t1, 2, { kind: 'hold' }), ev('ReloadStart', t1, 3), ev('NoiseBurst', t1, 4), ev('SearchDone', t1, 1, { found: 0 })];
    const shown = d.update(burst, t1, squad, 'all');
    expect(shown.length).toBeLessThanOrEqual(2);
    expect(Math.min(...shown.map((b) => b.priority))).toBeGreaterThanOrEqual(BARKS.ReloadStart.priority);
  });

  it('director reads each event once (own cursor)', () => {
    const d = new BarkDirector(TPS);
    const e = [ev('SoldierHit', T0, 1)];
    d.update(e, T0, squad, 'all');
    d.takeLogged();
    d.update(e, T0 + 100, squad, 'all');
    expect(d.takeLogged()).toHaveLength(0);
  });
});
