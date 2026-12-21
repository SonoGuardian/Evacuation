import { AUTOPAUSE_DEFAULTS, type AutoPauseSettings } from '../data/autopause';
import { EVENT_TYPES } from '../data/events';

const KEY = 'evacuation.autopause';

/** Auto-pause toggles saved in localStorage (UI only; storage may be unavailable). */
export function loadAutoPause(): AutoPauseSettings {
  const settings = { ...AUTOPAUSE_DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return settings;
    const saved = JSON.parse(raw) as Partial<Record<string, unknown>>;
    for (const type of EVENT_TYPES) if (typeof saved[type] === 'boolean') settings[type] = saved[type] as boolean;
  } catch {
    // Private mode or corrupt data: use defaults.
  }
  return settings;
}

export function saveAutoPause(settings: AutoPauseSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Not persisted; the setting still applies for this session.
  }
}
