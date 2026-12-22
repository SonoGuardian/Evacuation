import { BARK_RULES } from '../../data/barks';
import { t } from '../../i18n/en';
import type { Bubble } from './barkDirector';

/** Bubbles closer than this (tiles) are treated as overlapping: named and stacked. */
export const BUBBLE_OVERLAP = { dx: 3, dy: 1.2 } as const;

export interface BubbleSpot {
  bubble: Bubble;
  x: number;
  y: number;
  text: string;
  /** Extra rows to lift this bubble by (stacking when two would overlap). */
  stack: number;
  alpha: number;
}

/** Fade in / hold / fade out over the bubble's tick span; reduced motion shows it without fades. */
export function bubbleAlpha(b: Pick<Bubble, 'start' | 'end'>, tick: number, tps: number, reduceMotion: boolean): number {
  if (tick < b.start || tick >= b.end) return 0;
  if (reduceMotion) return 1;
  const inT = BARK_RULES.fadeInSeconds * tps;
  const outT = BARK_RULES.fadeOutSeconds * tps;
  const age = tick - b.start;
  const left = b.end - tick;
  return Math.max(0, Math.min(1, inT > 0 ? age / inT : 1, outT > 0 ? left / outT : 1));
}

/**
 * Where each bubble goes and what it says (pure, render reads it). The line gets the callsign
 * when the speaker is not selected (who said it?) or when bubbles overlap; overlapping bubbles stack.
 */
export function layoutBubbles(
  bubbles: readonly Bubble[],
  pos: (unitId: number) => { x: number; y: number; callsign: string } | null,
  selected: ReadonlySet<number>,
  tick: number,
  tps: number,
  reduceMotion: boolean,
): BubbleSpot[] {
  const spots: BubbleSpot[] = [];
  for (const b of [...bubbles].sort((a, c) => a.start - c.start || a.unitId - c.unitId)) {
    const p = pos(b.unitId);
    if (!p) continue;
    spots.push({ bubble: b, x: p.x, y: p.y, text: b.text, stack: 0, alpha: bubbleAlpha(b, tick, tps, reduceMotion) });
  }
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    let overlap = false;
    for (let j = 0; j < spots.length; j++) {
      if (i === j) continue;
      const o = spots[j];
      if (Math.abs(o.x - s.x) < BUBBLE_OVERLAP.dx && Math.abs(o.y - s.y) < BUBBLE_OVERLAP.dy) {
        overlap = true;
        if (j < i) s.stack = Math.max(s.stack, o.stack + 1);
      }
    }
    const who = pos(s.bubble.unitId)!.callsign;
    if (overlap || !selected.has(s.bubble.unitId)) s.text = t.barks.withName(who, s.bubble.text);
  }
  return spots;
}
