import { describe, expect, it } from 'vitest';
import { SOLDIER_CLIPS, ZOMBIE_CLIPS } from '../src/data/units/anim';
import { UNIT_KINDS, UNIT_KIND_DEFS } from '../src/data/units/unitKinds';
import type { AnimPick } from '../src/render/units/animator';
import { motionOffset } from '../src/render/units/motion';
import { soldierPose, zombiePose } from '../src/render/units/poses';

const pick = (wanted: AnimPick['wanted'], t: number): AnimPick => ({ clip: wanted, wanted, frame: 0, t, rotation: 0, dir: 0, hit: false });

describe('procedural unit layer (TASK 10c)', () => {
  it('has a pose for every clip, and aiming/dead poses differ by shape', () => {
    for (const c of SOLDIER_CLIPS) expect(soldierPose(c)).toBeTruthy();
    for (const c of ZOMBIE_CLIPS) expect(zombiePose(c)).toBeTruthy();
    expect(soldierPose('shoot')).toBe('aim');
    expect(soldierPose('dead')).toBe('dead');
    expect(zombiePose('run')).toBe('reach');
    expect(zombiePose('sleep')).toBe('sleep');
  });

  it('kicks back along facing on a shot and sways sideways while walking', () => {
    const shot = motionOffset(pick('shoot', 0), 0);
    expect(shot.dx).toBeLessThan(0);
    expect(Math.abs(shot.dy)).toBeLessThan(1e-9);
    const walk = motionOffset(pick('walk', 0.13), 0);
    expect(Math.abs(walk.dx)).toBeLessThan(1e-9);
    expect(walk.dy).not.toBe(0);
    const idle = motionOffset(pick('idle', 3), 5);
    expect([Math.abs(idle.dx), Math.abs(idle.dy), idle.scale, idle.alpha]).toEqual([0, 0, 1, 1]);
  });

  it('defines every unit kind, with Brute larger and Runner leaner than Walker', () => {
    for (const k of UNIT_KINDS) expect(UNIT_KIND_DEFS[k]).toBeDefined();
    expect(UNIT_KIND_DEFS['zombie.brute'].scale).toBeGreaterThan(UNIT_KIND_DEFS['zombie.walker'].scale);
    expect(UNIT_KIND_DEFS['zombie.runner'].shoulders).toBeLessThan(UNIT_KIND_DEFS['zombie.walker'].shoulders);
  });
});

describe('recolour by mask (TASK 10d)', () => {
  it('recolours only masked pixels and keeps their lightness', async () => {
    const { recolorPixels } = await import('../src/render/units/recolor');
    const sprite = new Uint8ClampedArray([128, 128, 128, 255, 64, 64, 64, 255, 128, 128, 128, 255, 10, 20, 30, 0]);
    const mask = new Uint8ClampedArray([0, 255, 0, 255, 0, 255, 0, 255, 0, 0, 0, 255, 255, 0, 0, 255]);
    recolorPixels(sprite, mask, { skin: 0xff0000, uniform: 0x40a040, accent: 0x0000ff });
    expect([...sprite.slice(0, 3)]).toEqual([64, 160, 64]);
    expect(sprite[5]).toBeLessThan(sprite[1]);
    expect([...sprite.slice(8, 11)]).toEqual([128, 128, 128]);
    expect([...sprite.slice(12, 15)]).toEqual([10, 20, 30]);
  });
});
