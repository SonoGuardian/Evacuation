import { describe, expect, it } from 'vitest';
import { BLUEPRINTS } from '../src/data/buildings';
import { CLIP_FALLBACK, ZOMBIE_CLIPS } from '../src/data/units/anim';
import { OUTFIT_SETS, ORIGIN_OUTFITS, ZOMBIE_VARIANTS, outfitSet } from '../src/data/units/outfits';
import { ZOMBIES } from '../src/data/zombies';
import { zombieVariant } from '../src/render/units/zombieVariants';
import { soldierPose, zombiePose } from '../src/render/units/poses';
import { makeZombie } from './helpers';

describe('zombie variants (TASK 10e)', () => {
  it('picks the same variant for the same zombie and map seed', () => {
    const z = makeZombie(17, { x: 1, y: 1 }, { origin: 'clinic' });
    expect(zombieVariant(z, 42)).toEqual(zombieVariant(z, 42));
    const keys = new Set(Array.from({ length: 60 }, (_, i) => zombieVariant(makeZombie(i + 1, { x: 1, y: 1 }), 42).key));
    expect(keys.size).toBeGreaterThan(1);
    expect(keys.size).toBeLessThanOrEqual(ZOMBIE_VARIANTS.perType.walker);
  });

  it('keeps the size jitter within bounds', () => {
    for (let i = 1; i <= 200; i++) {
      const v = zombieVariant(makeZombie(i, { x: 1, y: 1 }), 7);
      expect(Math.abs(v.scale - 1)).toBeLessThanOrEqual(ZOMBIE_VARIANTS.scaleJitter + 1e-9);
    }
  });

  it('maps every building type and the street to an outfit set, unknown to civilian', () => {
    for (const b of BLUEPRINTS) expect(ORIGIN_OUTFITS[b.id], b.id).toBeDefined();
    expect(outfitSet('street')).toBe('civilian');
    expect(outfitSet('nowhere')).toBe('civilian');
    for (const set of Object.values(ORIGIN_OUTFITS)) expect(OUTFIT_SETS[set].length).toBeGreaterThan(0);
  });

  it('dresses clinic and police zombies differently from street ones', () => {
    const z = (origin: string) => zombieVariant(makeZombie(5, { x: 1, y: 1 }, { origin }), 3).colors.uniform;
    const street = OUTFIT_SETS.civilian.map((o) => o.clothes);
    expect(street).not.toContain(z('police'));
    expect(street).not.toContain(z('clinic'));
  });

  it('covers every zombie clip for every type (procedural pose or fallback)', () => {
    for (const type of Object.keys(ZOMBIES)) {
      expect(ZOMBIE_VARIANTS.perType[type as keyof typeof ZOMBIES]).toBeGreaterThanOrEqual(3);
      for (const clip of ZOMBIE_CLIPS) {
        expect(zombiePose(clip)).toBeTruthy();
        expect(CLIP_FALLBACK[clip]).toBeDefined();
      }
    }
    expect(soldierPose('walk')).toBe('idle');
  });
});
