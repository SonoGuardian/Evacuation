import { describe, expect, it } from 'vitest';
import { bearingOf, type GameEvent } from '../src/sim/events';
import { focusFire, holdPosition, moveTo, setGait } from '../src/sim/commands';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const of = (events: readonly GameEvent[], type: GameEvent['type']) => events.filter((e) => e.type === type);

describe('bark events (TASK 12a)', () => {
  it('bearing covers all 8 sectors; edges go to the axis', () => {
    const cases: [number, number, string][] = [
      [0, -5, 'N'], [3, -3, 'NE'], [5, 0, 'E'], [4, 4, 'SE'], [0, 5, 'S'], [-2, 2, 'SW'], [-6, 0, 'W'], [-1, -1, 'NW'],
      [1, -5, 'N'], [5, -1, 'E'], [5, -3, 'NE'], [0, 0, 'N'],
    ];
    for (const [dx, dy, want] of cases) expect(bearingOf(dx, dy), `${dx},${dy}`).toBe(want);
    const edge = Math.SQRT2 - 1;
    expect(bearingOf(edge, -1)).toBe('N');
    expect(bearingOf(1, -edge)).toBe('E');
  });

  it('reload start and last magazine are emitted once, at the right tick', () => {
    const world = testWorld(['..........'], [makeSoldier(1, c(0, 0), { ammo: 1, spareMags: 1 })], [makeZombie(5, c(5, 0), { moveSpeed: 0, hp: 1000, maxHp: 1000 })]);
    const ctl = testController(world);
    runTicks(ctl, 200);
    const reload = of(world.events, 'ReloadStart');
    const low = of(world.events, 'LowAmmo');
    expect(reload.length).toBeGreaterThanOrEqual(1);
    expect(low).toHaveLength(1);
    expect(low[0].unitId).toBe(1);
    expect(low[0].tick).toBeGreaterThan(reload[0].tick);
  });

  it('orders answer on the tick they apply, also after a pause', () => {
    const ctl = makeController(3);
    const ids = ctl.world.units.map((u) => u.id);
    ctl.pause();
    ctl.issue(moveTo(ids, { x: ctl.world.map.spawn.x + 3, y: ctl.world.map.spawn.y }));
    runTicks(ctl, 10);
    expect(of(ctl.world.events, 'CommandApplied')).toHaveLength(0);
    ctl.resume();
    runTicks(ctl, 1);
    const e = of(ctl.world.events, 'CommandApplied');
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ unitId: ids[0], params: { kind: 'move' } });
    ctl.issue(holdPosition(ids));
    ctl.issue(setGait(ids, 'sneak'));
    ctl.issue(setGait(ids, 'walk'));
    runTicks(ctl, 1);
    expect(of(ctl.world.events, 'CommandApplied').map((x) => x.params?.kind)).toEqual(['move', 'hold', 'sneak']);
  });

  it('focus orders and soldier down carry their params', () => {
    const world = testWorld(['..........'], [makeSoldier(1, c(0, 0), { fireMode: 'hold', hp: 1 }), makeSoldier(2, c(8, 0), { fireMode: 'hold' })], [makeZombie(5, { x: 1.1, y: 0.5 }, { moveSpeed: 0 })]);
    const ctl = testController(world);
    ctl.issue(focusFire([2], 5));
    runTicks(ctl, 60);
    expect(of(world.events, 'CommandApplied')[0]).toMatchObject({ unitId: 2, params: { kind: 'focus' } });
    expect(of(world.events, 'SoldierDown')[0]).toMatchObject({ unitId: 1, params: { victimId: 1 } });
  });

  it('is deterministic', () => {
    const play = () => {
      const ctl = makeController(11);
      ctl.issue(moveTo(ctl.world.units.map((u) => u.id), { x: ctl.world.map.spawn.x + 6, y: ctl.world.map.spawn.y }));
      runTicks(ctl, 400);
      return JSON.stringify(ctl.world.events);
    };
    expect(play()).toBe(play());
  });
});
