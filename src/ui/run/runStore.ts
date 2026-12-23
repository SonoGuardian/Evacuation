import { RUN } from '../../data/run';
import { syncShelter } from '../base/shelterSync';
import { migrateRun } from '../../sim/run/migrate';
import { applyRunAction } from '../../sim/run/reducer';
import type { RunAction, RunLogEntry, RunState } from '../../sim/run/types';
import type { ArchivedRun } from '../viewmodels/runVM';

/** Result of reading the saved run: a run, nothing, or a save that had to be discarded. */
export type LoadResult = { run: RunState } | { run: null; discarded: boolean };

/** Read the saved run, filling fields added since it was saved (migrateRun). Unknown saves are discarded. */
export function loadRun(): LoadResult {
  try {
    const raw = localStorage.getItem(RUN.saveKey);
    if (!raw) return { run: null, discarded: false };
    const run = migrateRun(JSON.parse(raw));
    if (run) return { run };
    localStorage.removeItem(RUN.saveKey);
    return { run: null, discarded: true };
  } catch {
    try {
      localStorage.removeItem(RUN.saveKey);
    } catch {
      // storage unavailable
    }
    return { run: null, discarded: true };
  }
}

function saveRun(run: RunState): void {
  try {
    if (run.phase === 'won' || run.phase === 'lost') localStorage.removeItem(RUN.saveKey);
    else localStorage.setItem(RUN.saveKey, JSON.stringify(run));
  } catch {
    // Not saved (private mode / full storage); the run still works for this session.
  }
}

/** Finished runs, newest last, at most RUN.logRuns. Older saves stored bare logs (no date). */
export function loadArchive(): ArchivedRun[] {
  try {
    const raw = localStorage.getItem(RUN.logKey);
    const items: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items)) return [];
    return items.map((it) => (Array.isArray(it) ? { endedAt: null, log: it as RunLogEntry[] } : (it as ArchivedRun)));
  } catch {
    return [];
  }
}

/** Finished runs' logs, newest last (for "Copy run log"). */
export function loadRunLogs(): RunLogEntry[][] {
  return loadArchive().map((a) => a.log);
}

function archiveLog(run: RunState): void {
  try {
    const logs = [...loadArchive(), { endedAt: new Date().toISOString(), log: run.log }].slice(-RUN.logRuns);
    localStorage.setItem(RUN.logKey, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

/**
 * Holds the current run for the UI. The UI only dispatches actions; the pure reducer makes the
 * new state, which is saved after every action. Finished runs go to the run log archive.
 */
export class RunStore {
  constructor(private state: RunState) {
    this.state = syncShelter(state);
    saveRun(this.state);
  }

  get run(): RunState {
    return this.state;
  }

  dispatch(action: RunAction): RunState {
    const before = this.state;
    const reduced = applyRunAction(before, action);
    if (reduced === before) return before;
    const next = syncShelter(reduced);
    this.state = next;
    saveRun(next);
    const ended = (next.phase === 'won' || next.phase === 'lost') && before.phase !== 'won' && before.phase !== 'lost';
    if (ended) archiveLog(next);
    return next;
  }
}

/** Copy text to the clipboard; falls back to a selected textarea the player can copy by hand. */
export async function copyText(text: string, fallbackHost: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.className = 'copy-fallback';
    area.value = text;
    area.readOnly = true;
    fallbackHost.append(area);
    area.select();
    return false;
  }
}
