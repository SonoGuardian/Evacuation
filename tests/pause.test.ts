import { describe, expect, it } from 'vitest';
import { moveTo } from '../src/sim/commands';
import { makeController } from './helpers';

describe('pause and loop controller', () => {
  it('runs fixed ticks from real time and scales with speed', () => {
    const c = makeController();
    for (let i = 0; i < 10; i++) c.advance(100); // 1 s of real time
    expect(c.world.tick).toBe(20);
    c.setSpeed(2);
    expect(c.speed).toBe(2);
    for (let i = 0; i < 10; i++) c.advance(50); // 0.5 s at 2x = 1 s of game time
    expect(c.world.tick).toBe(40);
  });

  it('accumulates partial frames', () => {
    const c = makeController();
    c.advance(30);
    c.advance(30);
    expect(c.world.tick).toBe(1);
    c.advance(40);
    expect(c.world.tick).toBe(2);
  });

  it('caps ticks per advance so a long stall does not freeze the game', () => {
    const c = makeController();
    expect(c.advance(60_000)).toBe(c.config.maxTicksPerAdvance);
  });

  it('cycles speeds', () => {
    const c = makeController();
    expect(c.speed).toBe(1);
    c.cycleSpeed();
    expect(c.speed).toBe(2);
    c.cycleSpeed();
    expect(c.speed).toBe(1);
  });

  it('does not advance while paused', () => {
    const c = makeController();
    c.pause();
    expect(c.advance(5000)).toBe(0);
    c.tick();
    expect(c.world.tick).toBe(0);
  });

  it('queues orders issued while paused and applies them on resume', () => {
    const c = makeController();
    const unit = c.world.units[0];
    const start = { ...unit.pos };
    const target = { x: c.world.map.spawn.x, y: c.world.map.spawn.y + 3 };

    c.pause();
    c.issue(moveTo([unit.id], target));
    c.advance(2000);
    expect(c.pendingCommands).toHaveLength(1);
    expect(unit.moveTarget).toBeNull();
    expect(unit.pos).toEqual(start);

    c.resume();
    c.advance(50); // one tick
    expect(c.pendingCommands).toHaveLength(0);
    expect(unit.moveTarget).not.toBeNull();
    c.advance(1000);
    expect(unit.pos).not.toEqual(start);
  });

  it('applies several queued orders in issue order (last order for a unit wins)', () => {
    const c = makeController();
    const unit = c.world.units[0];
    const s = c.world.map.spawn;
    c.pause();
    c.issue(moveTo([unit.id], { x: s.x, y: s.y - 3 }));
    c.issue(moveTo([unit.id], { x: s.x, y: s.y + 3 }));
    expect(c.pendingCommands).toHaveLength(2);
    c.resume();
    c.tick();
    expect(unit.moveTarget?.y).toBeGreaterThan(s.y);
  });
});
