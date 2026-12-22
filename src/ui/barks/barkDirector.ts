import { BARK_RULES, type BarkSetting } from '../../data/barks';
import type { GameEvent } from '../../sim/events';
import { type BarkLine, type BarkSoldier, selectBark } from './selectBark';

/** A bubble on screen: shown from `start` to `end` (sim ticks). */
export interface Bubble extends BarkLine {
  start: number;
  end: number;
}

/**
 * Turns the sim event stream into at most `maxBubbles` bubbles (TASK 12b). Keeps its own cursor (last
 * event seq), so nothing is read twice or missed between frames. Pure: no DOM, no clock but sim ticks.
 */
export class BarkDirector {
  private lastSeq = -1;
  private readonly lastBark = new Map<number, number>();
  private readonly lastKind = new Map<string, number>();
  private bubbles: Bubble[] = [];
  private second = -1;
  private candidatesThisSecond = 0;
  /** Important lines accepted since the last `takeLogged()` (for the event log). */
  private logged: BarkLine[] = [];

  constructor(private readonly ticksPerSecond: number) {}

  /** Read new events, drop expired bubbles; returns the bubbles on screen. */
  update(events: readonly GameEvent[], tick: number, soldiers: readonly BarkSoldier[], setting: BarkSetting): readonly Bubble[] {
    this.bubbles = this.bubbles.filter((b) => b.end > tick && soldiers.some((s) => s.id === b.unitId && s.alive));
    for (const e of events) {
      if (e.seq <= this.lastSeq) continue;
      this.lastSeq = e.seq;
      const line = selectBark(e, { tick, ticksPerSecond: this.ticksPerSecond, setting, soldiers, lastBark: this.lastBark, lastKind: this.lastKind });
      if (line) this.offer(line);
    }
    return this.bubbles;
  }

  private offer(line: BarkLine): void {
    const sec = Math.floor(line.tick / this.ticksPerSecond);
    if (sec !== this.second) {
      this.second = sec;
      this.candidatesThisSecond = 0;
    }
    this.candidatesThisSecond++;
    const busy = this.candidatesThisSecond > BARK_RULES.burstCandidates;
    // One bubble per soldier: a new line from the same soldier replaces their old one.
    const own = this.bubbles.find((b) => b.unitId === line.unitId);
    if (own && own.priority > line.priority) return;
    const others = this.bubbles.filter((b) => b.unitId !== line.unitId);
    if (others.length >= BARK_RULES.maxBubbles || busy) {
      const lowest = [...others].sort((a, b) => a.priority - b.priority || a.start - b.start)[0];
      const full = others.length >= BARK_RULES.maxBubbles;
      if (full && (!lowest || lowest.priority >= line.priority)) return;
      if (busy && !full && others.length > 0 && others.every((b) => b.priority >= line.priority)) return;
      if (full) others.splice(others.indexOf(lowest), 1);
    }
    const start = line.tick;
    const end = start + Math.round(BARK_RULES.showSeconds * this.ticksPerSecond);
    this.bubbles = [...others, { ...line, start, end }];
    this.lastBark.set(line.unitId, line.tick);
    this.lastKind.set(`${line.unitId}|${line.kind}`, line.tick);
    if (line.category === 'important') this.logged.push(line);
  }

  /** Important lines since the last call (the event log appends them). */
  takeLogged(): BarkLine[] {
    const out = this.logged;
    this.logged = [];
    return out;
  }

  /** Dev tools: run made-up events through the same rules (they bypass the cursor, not the rules). */
  inject(events: readonly GameEvent[], tick: number, soldiers: readonly BarkSoldier[], setting: BarkSetting): void {
    for (const e of events) {
      const line = selectBark(e, { tick, ticksPerSecond: this.ticksPerSecond, setting, soldiers, lastBark: this.lastBark, lastKind: this.lastKind });
      if (line) this.offer(line);
    }
  }

  /** Dev tools: show a line now, skipping every rule but the bubble cap. */
  force(line: BarkLine): void {
    this.offer(line);
  }
}
