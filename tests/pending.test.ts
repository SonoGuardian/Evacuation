import { describe, expect, it } from 'vitest';
import { setFireMode, setFormation, setGait } from '../src/sim/commands';
import { effectiveFireMode, effectiveFormation, effectiveGait } from '../src/sim/pending';
import { makeController } from './helpers';

describe('settings queued during pause', () => {
  it('reflect the last queued order before it applies, and apply on resume', () => {
    const ctl = makeController();
    ctl.pause();
    const u = ctl.world.units[0];
    ctl.issue(setFireMode([u.id], 'free'));
    ctl.issue(setFireMode([u.id], 'hold'));
    ctl.issue(setGait([u.id], 'sneak'));
    ctl.issue(setFormation('line'));
    expect(u.fireMode).toBe('return');
    expect([effectiveFireMode(ctl, u), effectiveGait(ctl, u), effectiveFormation(ctl)]).toEqual(['hold', 'sneak', 'line']);
    ctl.resume();
    ctl.tick();
    expect([u.fireMode, u.gait, ctl.world.formation]).toEqual(['hold', 'sneak', 'line']);
  });
});
