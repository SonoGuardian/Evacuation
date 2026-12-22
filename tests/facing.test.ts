import { describe, expect, it } from 'vitest';
import { moveTo } from '../src/sim/commands';
import { facingOf } from '../src/sim/facing';
import { stepWorld } from '../src/sim/step';
import { FIRST_MISSION, makeController, makeSoldier, makeZombie, testWorld } from './helpers';

const ROOM = ['############', '#..........#', '#..........#', '#..........#', '#..........#', '############'];

describe('facing (TASK 10a)', () => {
  it('quantizes to 16 steps, 0 = east, clockwise with +y down', () => {
    expect(facingOf(1, 0, 9)).toBe(0);
    expect(facingOf(0, 1, 9)).toBe(4);
    expect(facingOf(-1, 0, 9)).toBe(8);
    expect(facingOf(0, -1, 9)).toBe(12);
    expect(facingOf(1, 1, 9)).toBe(2);
    expect(facingOf(1, -0.01, 9)).toBe(0);
    expect(facingOf(0, 0, 9)).toBe(9);
  });

  it('a walking soldier faces the way it walks, and keeps it when it stops', () => {
    const w = testWorld(ROOM, [makeSoldier(1, { x: 1.5, y: 2.5 })]);
    w.units[0].path = [{ x: 2, y: 2 }, { x: 3, y: 2 }];
    w.units[0].moveTarget = { x: 3, y: 2 };
    stepWorld(w, 0.05);
    expect(w.units[0].facing).toBe(0);
    for (let i = 0; i < 40; i++) stepWorld(w, 0.05);
    expect(w.units[0].path).toEqual([]);
    expect(w.units[0].facing).toBe(0);
  });

  it('a soldier aiming at a zombie faces it, even while walking away', () => {
    const w = testWorld(ROOM, [makeSoldier(1, { x: 5.5, y: 2.5 }, { fireMode: 'free' })], [makeZombie(9, { x: 5.5, y: 4.5 })]);
    w.units[0].path = [{ x: 4, y: 2 }];
    stepWorld(w, 0.05);
    expect(w.units[0].targetId).toBe(9);
    expect(w.units[0].facing).toBe(4);
  });

  it('a zombie at its target faces it (melee)', () => {
    const w = testWorld(ROOM, [makeSoldier(1, { x: 3.5, y: 2.5 })], [makeZombie(9, { x: 4.4, y: 2.5 }, { targetId: 1 })]);
    stepWorld(w, 0.05);
    expect(w.zombies[0].facing).toBe(8);
  });

  it('records shot and hit ticks', () => {
    const w = testWorld(ROOM, [makeSoldier(1, { x: 2.5, y: 2.5 }, { fireMode: 'free' })], [makeZombie(9, { x: 6.5, y: 2.5 })]);
    for (let i = 0; i < 60 && w.units[0].lastShotTick === null; i++) stepWorld(w, 0.05);
    expect(w.units[0].lastShotTick).not.toBeNull();
    for (let i = 0; i < 100 && w.zombies[0].lastHitTick === null; i++) stepWorld(w, 0.05);
    expect(w.zombies[0].lastHitTick).not.toBeNull();
  });

  it('same seed + same commands = same facing history', () => {
    const history = () => {
      const c = makeController(77, FIRST_MISSION);
      const ids = c.world.units.map((u) => u.id);
      c.issue(moveTo(ids, { x: c.world.map.spawn.x + 9, y: c.world.map.spawn.y + 2 }));
      const out: number[] = [];
      for (let i = 0; i < 300; i++) {
        c.tick();
        out.push(...c.world.units.map((u) => u.facing), ...c.world.zombies.map((z) => z.facing));
      }
      return out;
    };
    const a = history();
    expect(a).toEqual(history());
    expect(new Set(a).size).toBeGreaterThan(1);
  });

  it('zombies record where they spawned', () => {
    const c = makeController(5, FIRST_MISSION);
    const types = new Set(c.world.map.buildings.map((b) => b.type));
    for (const z of c.world.zombies) expect(z.origin === 'street' || types.has(z.origin as never)).toBe(true);
  });
});
