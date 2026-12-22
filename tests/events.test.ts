import { describe, expect, it } from 'vitest';
import { AUTOPAUSE, AUTOPAUSE_DEFAULTS } from '../src/data/autopause';
import { EVENT_LOG } from '../src/data/events';
import { SIM_CONFIG } from '../src/data/sim';
import { checkAutoPause, createAutoPauseState } from '../src/sim/autoPause';
import { type GameEvent, pushEvent } from '../src/sim/events';
import { makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const quiet = { fireMode: 'hold' as const };
const types = (events: readonly GameEvent[]) => events.map((e) => e.type);

describe('sim events', () => {
  it('Contact fires once per zombie, on the tick it is first seen', () => {
    const map = ['..........', '####.#####', '..........'];
    const world = testWorld(map, [makeSoldier(1, c(0, 0), quiet)], [
      makeZombie(5, c(8, 0), { moveSpeed: 0 }),
      makeZombie(6, c(8, 2), { moveSpeed: 0 }),
    ]);
    const ctl = testController(world);
    ctl.tick();
    expect(world.events).toEqual([{ seq: 0, tick: 0, type: 'Contact', zombieId: 5, unitId: 1, params: { bearing: 'E' } }]);
    runTicks(ctl, 40);
    expect(types(world.events)).toEqual(['Contact']);
  });

  it('SoldierHit then SoldierDown when a zombie kills a soldier', () => {
    const world = testWorld(['....'], [makeSoldier(1, c(0, 0), { ...quiet, hp: 15 })], [makeZombie(5, c(1, 0), { spotted: true })]);
    runTicks(testController(world), 60);
    expect(types(world.events)).toEqual(['SoldierHit', 'SoldierDown']);
    expect(world.events[1]).toMatchObject({ unitId: 1, zombieId: 5 });
  });

  it('OutOfAmmo fires once per soldier', () => {
    const world = testWorld(['......'], [makeSoldier(1, c(0, 0), { ammo: 1, spareMags: 0 })], [
      makeZombie(5, c(4, 0), { moveSpeed: 0, hp: 1e6, maxHp: 1e6, spotted: true }),
    ]);
    runTicks(testController(world), 100);
    expect(types(world.events)).toEqual(['OutOfAmmo']);
  });

  it('the ring buffer keeps only the last events', () => {
    const world = testWorld(['..'], [], []);
    for (let i = 0; i < EVENT_LOG.bufferSize + 10; i++) pushEvent(world, 'SoldierHit');
    expect(world.events).toHaveLength(EVENT_LOG.bufferSize);
    expect(world.events[0].seq).toBe(10);
  });
});

describe('auto-pause', () => {
  const ev = (seq: number, tick: number, type: GameEvent['type']): GameEvent => ({ seq, tick, type });
  const tps = SIM_CONFIG.ticksPerSecond;

  it('pauses on enabled events only, and handles each event once', () => {
    const state = createAutoPauseState();
    const events = [ev(0, 1, 'SoldierHit'), ev(1, 1, 'SoldierDown')];
    expect(checkAutoPause(events, AUTOPAUSE_DEFAULTS, state, tps)?.type).toBe('SoldierDown');
    expect(checkAutoPause(events, AUTOPAUSE_DEFAULTS, state, tps)).toBeNull();
  });

  it('Contact does not pause by default', () => {
    expect(checkAutoPause([ev(0, 1, 'Contact')], AUTOPAUSE_DEFAULTS, createAutoPauseState(), tps)).toBeNull();
  });

  it('Contact pauses (when enabled) respect the cooldown', () => {
    const state = createAutoPauseState();
    const on = { ...AUTOPAUSE_DEFAULTS, Contact: true };
    const cd = AUTOPAUSE.contactCooldownSeconds * tps;
    const all = [ev(0, 10, 'Contact')];
    expect(checkAutoPause(all, on, state, tps)).not.toBeNull();
    all.push(ev(1, 10 + cd - 1, 'Contact'));
    expect(checkAutoPause(all, on, state, tps)).toBeNull();
    all.push(ev(2, 10 + cd, 'Contact'));
    expect(checkAutoPause(all, on, state, tps)).not.toBeNull();
  });

  it('the controller pauses right after the tick that produced the event', () => {
    const world = testWorld(['..........'], [makeSoldier(1, c(0, 0), quiet)], [makeZombie(5, c(8, 0), { moveSpeed: 0 })]);
    const ctl = testController(world);
    ctl.autoPause = { ...AUTOPAUSE_DEFAULTS, Contact: true };
    expect(ctl.advance(1000)).toBe(1);
    expect(ctl.paused).toBe(true);
    expect(ctl.autoPauseReason?.type).toBe('Contact');
    ctl.resume();
    expect(ctl.autoPauseReason).toBeNull();
  });
});
