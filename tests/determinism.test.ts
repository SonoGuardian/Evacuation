import { describe, expect, it } from 'vitest';
import type { Command } from '../src/sim/commands';
import { holdPosition, moveTo } from '../src/sim/commands';
import { snapshot } from '../src/sim/world';
import { makeController } from './helpers';

/** A scripted session: commands issued at given ticks, with pauses in between. */
function play(seed: number): string {
  const c = makeController(seed);
  const ids = c.world.units.map((u) => u.id);
  const s = c.world.map.spawn;
  const script: Record<number, Command[]> = {
    0: [moveTo(ids, { x: s.x + 8, y: s.y })],
    37: [moveTo([ids[0]], { x: 20, y: 3 }), moveTo([ids[2], ids[3]], { x: 25, y: 16 })],
    90: [holdPosition([ids[1]])],
    120: [moveTo(ids, { x: 14, y: 9 })],
  };
  for (let i = 0; i < 400; i++) {
    for (const cmd of script[i] ?? []) c.issue(cmd);
    if (i === 60) {
      c.pause();
      c.issue(moveTo([ids[1]], { x: 5, y: 2 }));
      c.advance(10_000); // time passes while paused: nothing happens
      c.resume();
    }
    c.tick();
  }
  return snapshot(c.world);
}

describe('determinism', () => {
  it('same seed + same commands = identical state after N ticks', () => {
    expect(play(2024)).toBe(play(2024));
  });

  it('different seeds give different results', () => {
    expect(play(1)).not.toBe(play(2));
  });

  it('frame timing does not matter, only ticks do', () => {
    const a = makeController(77);
    const b = makeController(77);
    const ids = a.world.units.map((u) => u.id);
    const target = { x: 15, y: 10 };
    a.issue(moveTo(ids, target));
    b.issue(moveTo(ids, target));
    for (let i = 0; i < 100; i++) a.advance(50); // 100 ticks, steady frames
    let ran = 0;
    const frames = [16, 33, 7, 120, 3, 49];
    for (let i = 0; ran < 100; i++) {
      const f = Math.min(frames[i % frames.length], (100 - ran) * 50);
      ran += b.advance(f);
    }
    expect(b.world.tick).toBe(100);
    expect(snapshot(b.world)).toBe(snapshot(a.world));
  });
});
