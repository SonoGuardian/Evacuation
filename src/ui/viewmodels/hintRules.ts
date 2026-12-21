import { HINTS, type HintId } from '../../data/hints';

/** What the HUD knows this frame, for deciding on a first-time hint. */
export interface HintContext {
  missionSeconds: number;
  hasSelection: boolean;
  paused: boolean;
  contact: boolean;
  squadAmmoShare: number;
  hitWhileFree: boolean;
}

/** The hint to show now, if any: the first unseen one whose trigger holds (pure). */
export function nextHint(ctx: HintContext, seen: ReadonlySet<HintId>): HintId | null {
  if (ctx.missionSeconds < HINTS.graceSeconds) return null;
  const triggers: [HintId, boolean][] = [
    ['firstContact', ctx.contact],
    ['hitOnFree', ctx.hitWhileFree],
    ['lowAmmo', ctx.squadAmmoShare < HINTS.lowAmmoShare],
    ['firstPause', ctx.paused],
    ['firstSelection', ctx.hasSelection],
  ];
  for (const [id, on] of triggers) if (on && !seen.has(id)) return id;
  return null;
}
