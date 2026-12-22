import { describe, expect, it } from 'vitest';
import { BLUEPRINTS } from '../src/data/buildings';
import { blueprintVariants, entrancesOf, loadBlueprint, validateBlueprint } from '../src/sim/blueprints';

describe('building blueprints (8b)', () => {
  for (const bp of BLUEPRINTS) {
    it(`${bp.id} validates in every rotation and mirror`, () => {
      const variants = blueprintVariants(bp);
      expect(variants.length).toBe((bp.rotations ? 4 : 1) * (bp.mirror ? 2 : 1));
      for (const g of variants) {
        expect(() => validateBlueprint(bp, g)).not.toThrow();
        expect(entrancesOf(g)).toHaveLength(bp.entrances);
      }
    });
  }

  it('rejects multi-floor blueprints with a clear message', () => {
    const bp = { ...BLUEPRINTS[0], floors: [BLUEPRINTS[0].floors[0], BLUEPRINTS[0].floors[0]] };
    expect(() => loadBlueprint(bp)).toThrow(/multi-floor not supported yet/);
  });

  it('rejects unknown characters, wrong sizes and unreachable rooms', () => {
    const base = BLUEPRINTS.find((b) => b.id === 'house')!;
    expect(() => loadBlueprint({ ...base, floors: [['#?#']] , size: { w: 3, h: 1 } })).toThrow(/unknown character/);
    expect(() => loadBlueprint({ ...base, size: { w: 9, h: 6 } })).toThrow(/size.w/);
    const sealed = { ...base, size: { w: 5, h: 5 }, entrances: 1, populations: [], floors: [['##D##', '#...#', '#####', '#.#.#', '#####']] };
    expect(() => validateBlueprint(sealed)).toThrow(/unreachable/);
  });
});
