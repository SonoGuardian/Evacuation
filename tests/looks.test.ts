import { describe, expect, it } from 'vitest';
import { ACCENTS, HAIR_COLORS, HAIR_STYLES, HEADGEAR, LOOKS, SKIN_TONES, UNIFORMS } from '../src/data/units/looks';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { generateLook } from '../src/sim/look';
import { migrateRun } from '../src/sim/run/migrate';
import { createRun } from '../src/sim/run/reducer';
import { makeSurvivor } from '../src/sim/run/roster';
import { lookKey } from '../src/render/units/lookKey';

describe('soldier looks (TASK 10d)', () => {
  it('is deterministic and within palette bounds', () => {
    for (let id = 1; id <= 500; id++) {
      const l = generateLook('run-a', id);
      expect(l).toEqual(generateLook('run-a', id));
      expect(l.skin).toBeLessThan(SKIN_TONES.length);
      expect(l.hair).toBeLessThan(HAIR_COLORS.length);
      expect(l.hairStyle).toBeLessThan(HAIR_STYLES);
      expect(l.accent).toBeLessThan(ACCENTS.length);
      expect(l.uniform).toBeLessThan(UNIFORMS.length);
      expect(UNIFORMS[l.uniform].civilian).toBe(false);
      expect(HEADGEAR).toContain(l.headgear);
      expect(l.body).toBeLessThan(LOOKS.bodies);
    }
  });

  it('dresses survivors in civilian clothes without helmets', () => {
    for (let id = 1; id <= 200; id++) {
      const l = generateLook('run-b', id, true);
      expect(UNIFORMS[l.uniform].civilian).toBe(true);
      expect(l.headgear).not.toBe('helmet');
    }
    expect(UNIFORMS[makeSurvivor(createRun('s'), 'n1').look.uniform].civilian).toBe(true);
  });

  it('rarely repeats: pair duplicate rate over 10 000 ids is below the data threshold', () => {
    const counts = new Map<string, number>();
    const N = 10_000;
    for (let id = 1; id <= N; id++) {
      const k = lookKey(generateLook('dup-check', id));
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    let pairs = 0;
    for (const n of counts.values()) pairs += (n * (n - 1)) / 2;
    expect(pairs / ((N * (N - 1)) / 2)).toBeLessThan(LOOKS.maxPairDuplicateRate);
  });

  it('gives the starting four distinct hand-picked looks', () => {
    expect(new Set(STARTING_SQUAD.map((s) => lookKey(s.look))).size).toBe(4);
    expect(createRun('x').roster.map((s) => s.look)).toEqual(STARTING_SQUAD.map((s) => s.look));
  });

  it('derives the same look every time for an old save without looks', () => {
    const old = JSON.parse(JSON.stringify(createRun('old')));
    for (const s of old.roster) delete s.look;
    const a = migrateRun(JSON.parse(JSON.stringify(old)));
    const b = migrateRun(JSON.parse(JSON.stringify(old)));
    expect(a).not.toBeNull();
    expect(a!.roster.map((s) => s.look)).toEqual(b!.roster.map((s) => s.look));
    expect(a!.roster[0].look).toEqual(generateLook('old', a!.roster[0].id));
    expect(migrateRun(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });
});
