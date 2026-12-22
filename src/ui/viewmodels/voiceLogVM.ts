import type { VoiceLine } from '../../input/viewRequests';
import type { LogLine } from './hudVM';

export type LogFilter = 'all' | 'voices';

/**
 * Event log with barks (TASK 12c): voice lines are merged into the grouped sim lines by tick
 * (a voice line sorts after a sim line of the same tick), or shown alone with the Voices filter.
 * Same age window and line limit as the plain log. Voice keys are negative so they never clash.
 */
export function withVoices(
  lines: readonly LogLine[],
  voices: readonly VoiceLine[],
  opts: { tick: number; maxAgeTicks: number | null; limit: number; filter: LogFilter; showVoices: boolean },
): LogLine[] {
  const fresh = voices.filter((v) => opts.maxAgeTicks === null || opts.tick - v.tick <= opts.maxAgeTicks);
  const voiceLines: LogLine[] = opts.showVoices ? fresh.map((v) => ({ key: -1 - v.id, type: 'Voice', text: v.text, count: 1, tick: v.tick })) : [];
  if (opts.filter === 'voices') return voiceLines.slice(-opts.limit);
  const merged: LogLine[] = [];
  let i = 0;
  for (const l of lines) {
    while (i < voiceLines.length && voiceLines[i].tick < l.tick) merged.push(voiceLines[i++]);
    merged.push(l);
  }
  while (i < voiceLines.length) merged.push(voiceLines[i++]);
  return merged.slice(-opts.limit);
}
