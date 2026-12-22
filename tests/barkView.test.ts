import { describe, expect, it } from 'vitest';
import { BARK_RULES } from '../src/data/barks';
import { UI_SETTINGS_DEFAULTS } from '../src/data/uiSettings';
import type { Bubble } from '../src/ui/barks/barkDirector';
import { bubbleAlpha, layoutBubbles } from '../src/ui/barks/bubbleLayout';
import { withVoices } from '../src/ui/viewmodels/voiceLogVM';
import type { LogLine } from '../src/ui/viewmodels/hudVM';

const TPS = 20;
const bubble = (unitId: number, start: number, text = 'Moving.'): Bubble => ({
  unitId, kind: 'move', key: 'moving1', text, priority: 20, category: 'all', tick: start, start, end: start + BARK_RULES.showSeconds * TPS,
});
const pos = (id: number) => ({ 1: { x: 2, y: 2, callsign: 'Anvil' }, 2: { x: 3, y: 2, callsign: 'Rook' }, 3: { x: 20, y: 9, callsign: 'Patch' } })[id] ?? null;

describe('bark bubbles and voices (TASK 12c)', () => {
  it('defaults: Important barks, voices in the log', () => {
    expect(UI_SETTINGS_DEFAULTS.barks).toBe('important');
    expect(UI_SETTINGS_DEFAULTS.barkLog).toBe(true);
  });

  it('fades by ticks (pause freezes it: same tick, same alpha); reduced motion has no fade', () => {
    const b = bubble(1, 100);
    expect(bubbleAlpha(b, 100, TPS, false)).toBe(0);
    expect(bubbleAlpha(b, 101, TPS, false)).toBeCloseTo(1 / 3);
    expect(bubbleAlpha(b, 110, TPS, false)).toBe(1);
    expect(bubbleAlpha(b, b.end - 4, TPS, false)).toBeCloseTo(0.5);
    expect(bubbleAlpha(b, b.end, TPS, false)).toBe(0);
    expect(bubbleAlpha(b, 100, TPS, true)).toBe(1);
  });

  it('a selected soldier alone says the bare line; unselected or overlapping get the callsign and stack', () => {
    expect(layoutBubbles([bubble(1, 100)], pos, new Set([1]), 110, TPS, false)[0].text).toBe('Moving.');
    expect(layoutBubbles([bubble(3, 100)], pos, new Set(), 110, TPS, false)[0].text).toBe('Patch: Moving.');
    const both = layoutBubbles([bubble(1, 100), bubble(2, 101)], pos, new Set([1, 2]), 110, TPS, false);
    expect(both.map((s) => s.text)).toEqual(['Anvil: Moving.', 'Rook: Moving.']);
    expect(both.map((s) => s.stack)).toEqual([0, 1]);
  });

  it('voices merge into the log by tick, or alone with the Voices filter, or not at all', () => {
    const lines: LogLine[] = [
      { key: 1, type: 'Contact', text: 'Contact: Walker', count: 1, tick: 10 },
      { key: 2, type: 'SoldierHit', text: 'Rook is hit', count: 1, tick: 30 },
    ];
    const voices = [{ id: 0, tick: 10, text: 'Anvil: Contact, east.' }, { id: 1, tick: 31, text: "Rook: I'm hit." }];
    const opts = { tick: 40, maxAgeTicks: null, limit: 10, filter: 'all' as const, showVoices: true };
    expect(withVoices(lines, voices, opts).map((l) => l.tick)).toEqual([10, 10, 30, 31]);
    expect(withVoices(lines, voices, opts)[1].type).toBe('Voice');
    expect(withVoices(lines, voices, { ...opts, filter: 'voices' }).map((l) => l.text)).toEqual(['Anvil: Contact, east.', "Rook: I'm hit."]);
    expect(withVoices(lines, voices, { ...opts, showVoices: false })).toHaveLength(2);
  });
});
