import { describe, expect, it } from 'vitest';
import { CLIP_FALLBACK, SOLDIER_CLIPS, ZOMBIE_CLIPS } from '../src/data/units/anim';
import { type AnimContext, directionRow, phaseOffset, pickClip, resolveClip } from '../src/render/units/animator';
import { makeSoldier, makeZombie } from './helpers';

const ALL = Object.fromEntries([...SOLDIER_CLIPS, ...ZOMBIE_CLIPS].map((c) => [c, { frames: 4, fps: 10 }]));
const ctx = (tick: number, clips: AnimContext['clips'] = ALL): AnimContext => ({ tick, ticksPerSecond: 20, clips, directions: 'rotate' });
const here = { x: 2.5, y: 2.5 };
const away = { x: 2.4, y: 2.5 };

describe('animator: soldier clips', () => {
  const cases: [string, Parameters<typeof makeSoldier>[2], { x: number; y: number }, string][] = [
    ['standing', {}, here, 'idle'],
    ['standing, aiming', { targetId: 9 }, here, 'idle_aim'],
    ['walking', {}, away, 'walk'],
    ['walking, aiming', { targetId: 9 }, away, 'walk_aim'],
    ['sneaking', { gait: 'sneak' }, away, 'sneak'],
    ['just fired', { lastShotTick: 99, targetId: 9 }, here, 'shoot'],
    ['reloading', { reloadLeft: 1 }, here, 'reload'],
    ['healing', { heal: { targetId: 2, approaching: false, left: 2, hpAtStart: 10 } }, here, 'channel'],
    ['dying', { diedAt: 95 }, here, 'death'],
    ['dead', { diedAt: 10 }, here, 'dead'],
  ];
  for (const [name, over, prev, clip] of cases) {
    it(name, () => {
      expect(pickClip(makeSoldier(1, here, over), 'soldier', ctx(100), prev).clip).toBe(clip);
    });
  }
  it('shows the hit flash on top of the base clip', () => {
    const p = pickClip(makeSoldier(1, here, { lastHitTick: 98 }), 'soldier', ctx(100), away);
    expect(p.clip).toBe('walk');
    expect(p.hit).toBe(true);
    expect(pickClip(makeSoldier(1, here, { lastHitTick: 50 }), 'soldier', ctx(100), away).hit).toBe(false);
  });
});

describe('animator: zombie clips', () => {
  it('sleeps, idles, shambles, runs, attacks and dies', () => {
    const z = (over: Parameters<typeof makeZombie>[2]) => makeZombie(9, here, over);
    expect(pickClip(z({ idle: 'sleeping' }), 'zombie', ctx(100), here).clip).toBe('sleep');
    expect(pickClip(z({}), 'zombie', ctx(100), here).clip).toBe('idle');
    expect(pickClip(z({ idle: 'wandering' }), 'zombie', ctx(100), away).clip).toBe('shamble');
    expect(pickClip(z({ targetId: 1 }), 'zombie', ctx(100), away).clip).toBe('run');
    expect(pickClip(z({}), 'zombie', ctx(100), away, true).clip).toBe('run');
    expect(pickClip(z({ lastAttackTick: 97 }), 'zombie', ctx(100), here).clip).toBe('attack');
    expect(pickClip(z({ diedAt: 99 }), 'zombie', ctx(100), here).clip).toBe('death');
    expect(pickClip(z({ diedAt: 1 }), 'zombie', ctx(100), here).clip).toBe('dead');
  });
});

describe('animator: fallbacks, timing, direction', () => {
  it('falls back shoot -> idle_aim -> idle and run -> shamble -> walk', () => {
    expect(resolveClip('shoot', { idle: { frames: 1 } })).toBe('idle');
    expect(resolveClip('shoot', { idle_aim: { frames: 1 }, idle: { frames: 1 } })).toBe('idle_aim');
    expect(resolveClip('run', { walk: { frames: 4 } })).toBe('walk');
    expect(resolveClip('run', {})).toBe('run');
    for (const [clip, chain] of Object.entries(CLIP_FALLBACK)) expect(chain).not.toContain(clip);
  });

  it('pausing freezes the frame; ticks advance it', () => {
    const u = makeSoldier(1, here);
    const a = pickClip(u, 'soldier', ctx(100), away);
    expect(pickClip(u, 'soldier', ctx(100), away)).toEqual(a);
    expect(pickClip(u, 'soldier', ctx(102), away).frame).not.toBe(a.frame);
  });

  it('one-shot clips run from their event and hold the last frame', () => {
    const u = makeSoldier(1, here, { lastShotTick: 100, targetId: 9 });
    expect(pickClip(u, 'soldier', ctx(100), here).frame).toBe(0);
    expect(pickClip(u, 'soldier', ctx(102), here).frame).toBe(1);
  });

  it('phase offsets are deterministic and differ between units', () => {
    expect(phaseOffset(7)).toBe(phaseOffset(7));
    const offs = new Set(Array.from({ length: 50 }, (_, i) => phaseOffset(i + 1)));
    expect(offs.size).toBeGreaterThan(40);
  });

  it('maps facing to rotation or the nearest direction row', () => {
    expect(directionRow(0, '8dir')).toBe(0);
    expect(directionRow(4, '8dir')).toBe(2);
    expect(directionRow(15, '8dir')).toBe(0);
    expect(directionRow(6, '4dir')).toBe(2);
    expect(pickClip(makeSoldier(1, here, { facing: 4 }), 'soldier', ctx(1)).rotation).toBeCloseTo(Math.PI / 2);
  });
});
