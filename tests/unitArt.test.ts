import { describe, expect, it } from 'vitest';
import { ART_KIND_IDS } from '../src/data/art/kinds';
import { zombieBadge, zombieState } from '../src/render/art/zombieBadge';
import { makeZombie } from './helpers';

describe('zombie badges', () => {
  it('maps every state to a registered badge, and standing to none', () => {
    const z = makeZombie(1, { x: 1.5, y: 1.5 }, { idle: 'sleeping' });
    expect(zombieBadge(z)).toBe('badge.sleeping');
    z.idle = 'wandering';
    expect(zombieBadge(z)).toBe('badge.wandering');
    z.idle = 'standing';
    expect(zombieBadge(z)).toBeNull();
    z.investigate = { x: 3, y: 3 } as never;
    expect(zombieState(z)).toBe('investigating');
    z.targetId = 7;
    expect(zombieBadge(z)).toBe('badge.chasing');
    for (const s of ['sleeping', 'wandering', 'chasing', 'investigating']) expect(ART_KIND_IDS).toContain(`badge.${s}`);
  });
});
