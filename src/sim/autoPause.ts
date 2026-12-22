import { isLogEvent } from '../data/events';
import { AUTOPAUSE, type AutoPauseSettings } from '../data/autopause';
import type { GameEvent } from './events';

/** Remembered between checks: last handled event and when Contact last paused. */
export interface AutoPauseState {
  lastSeq: number;
  lastContactPauseTick: number | null;
}

export function createAutoPauseState(): AutoPauseState {
  return { lastSeq: -1, lastContactPauseTick: null };
}

/**
 * Pure decision: should the game pause because of events newer than `state.lastSeq`?
 * Returns the event that caused the pause (the first enabled one), or null. Contact pauses respect
 * a cooldown so a trickle of zombies does not freeze the game. Updates `state`.
 */
export function checkAutoPause(
  events: readonly GameEvent[],
  settings: AutoPauseSettings,
  state: AutoPauseState,
  ticksPerSecond: number,
): GameEvent | null {
  let reason: GameEvent | null = null;
  const cooldown = AUTOPAUSE.contactCooldownSeconds * ticksPerSecond;
  for (const e of events) {
    if (e.seq <= state.lastSeq) continue;
    state.lastSeq = e.seq;
    if (reason || !isLogEvent(e.type) || !settings[e.type]) continue;
    if (e.type === 'Contact') {
      const last = state.lastContactPauseTick;
      if (last !== null && e.tick - last < cooldown) continue;
      state.lastContactPauseTick = e.tick;
    }
    reason = e;
  }
  return reason;
}
