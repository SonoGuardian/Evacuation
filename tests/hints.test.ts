import { describe, expect, it } from 'vitest';
import { nextHint, type HintContext } from '../src/ui/viewmodels/hintRules';
import { HINT_IDS } from '../src/data/hints';
import { t } from '../src/i18n/en';

const calm: HintContext = { missionSeconds: 10, hasSelection: false, paused: false, contact: false, squadAmmoShare: 1, hitWhileFree: false };

describe('first-time hints', () => {
  it('never in the first 3 seconds', () => {
    expect(nextHint({ ...calm, missionSeconds: 2.9, hasSelection: true }, new Set())).toBeNull();
    expect(nextHint({ ...calm, missionSeconds: 3, hasSelection: true }, new Set())).toBe('firstSelection');
  });
  it('shows each hint once, most urgent first', () => {
    const ctx = { ...calm, hasSelection: true, contact: true };
    expect(nextHint(ctx, new Set())).toBe('firstContact');
    expect(nextHint(ctx, new Set(['firstContact']))).toBe('firstSelection');
    expect(nextHint(ctx, new Set(['firstContact', 'firstSelection']))).toBeNull();
  });
  it('low ammo below 25% of the starting rounds', () => {
    expect(nextHint({ ...calm, squadAmmoShare: 0.25 }, new Set())).toBeNull();
    expect(nextHint({ ...calm, squadAmmoShare: 0.24 }, new Set())).toBe('lowAmmo');
  });
  it('every hint has text', () => {
    for (const id of HINT_IDS) expect(t.help.hints[id].length).toBeGreaterThan(0);
  });
});
