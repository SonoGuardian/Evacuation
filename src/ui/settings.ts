import { CASUALTY_VIBRATION_MS, UI_SCALE_FACTORS, UI_SETTINGS_DEFAULTS, UI_SETTINGS_KEY, type UiSettings } from '../data/uiSettings';
import { DISPLAY_PREFS } from '../render/displayPrefs';
import { AUTOPAUSE_DEFAULTS, AUTOPAUSE_OPTIONS, type AutoPauseSettings } from '../data/autopause';

const KEY = 'evacuation.autopause';

/** Auto-pause toggles saved in localStorage (UI only; storage may be unavailable). */
export function loadAutoPause(): AutoPauseSettings {
  const settings = { ...AUTOPAUSE_DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return settings;
    const saved = JSON.parse(raw) as Partial<Record<string, unknown>>;
    for (const type of AUTOPAUSE_OPTIONS) if (typeof saved[type] === 'boolean') settings[type] = saved[type] as boolean;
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

/** UI settings (scale, motion, contrast...). Unknown or broken values fall back to defaults. */
export function loadUiSettings(): UiSettings {
  const s = { ...UI_SETTINGS_DEFAULTS };
  try {
    const raw = localStorage.getItem(UI_SETTINGS_KEY);
    if (!raw) return s;
    const saved = JSON.parse(raw) as Partial<Record<keyof UiSettings, unknown>>;
    if (saved.uiScale === 'S' || saved.uiScale === 'M' || saved.uiScale === 'L') s.uiScale = saved.uiScale;
    if (saved.barks === 'off' || saved.barks === 'important' || saved.barks === 'all') s.barks = saved.barks;
    if (saved.visualStyle === 'grim' || saved.visualStyle === 'original') s.visualStyle = saved.visualStyle;
    for (const k of ['reduceMotion', 'confirmAbandon', 'noiseRings', 'vibrateOnCasualty', 'highContrast', 'devTools', 'barkLog', 'shelterAnimations', 'shelterListView', 'inventoryHaptics'] as const) {
      if (typeof saved[k] === 'boolean') s[k] = saved[k] as boolean;
    }
    const mem = saved.screenMemory;
    if (mem && typeof mem === 'object' && !Array.isArray(mem)) s.screenMemory = Object.fromEntries(Object.entries(mem).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
    if (Array.isArray(saved.pinnedResources)) s.pinnedResources = saved.pinnedResources.filter((x): x is string => typeof x === 'string');
  } catch {
    // defaults
  }
  return s;
}

/** Last tab or filter of a screen; `fallback` when unknown or no longer valid. */
export function recall<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const v = loadUiSettings().screenMemory[key];
  return (allowed as readonly string[]).includes(v ?? '') ? (v as T) : fallback;
}

export function remember(key: string, value: string): void {
  const s = loadUiSettings();
  if (s.screenMemory[key] === value) return;
  saveUiSettings({ ...s, screenMemory: { ...s.screenMemory, [key]: value } });
}

export function saveUiSettings(s: UiSettings): void {
  try {
    localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // session only
  }
  applyUiSettings(s);
}

/** Apply to the page (root font scale, classes) and to the renderer's display prefs. */
export function applyUiSettings(s: UiSettings = loadUiSettings()): void {
  const root = document.documentElement;
  root.style.setProperty('--ui-scale', String(UI_SCALE_FACTORS[s.uiScale]));
  root.style.fontSize = `${100 * UI_SCALE_FACTORS[s.uiScale]}%`;
  root.classList.toggle('reduce-motion', s.reduceMotion);
  root.classList.toggle('high-contrast', s.highContrast);
  DISPLAY_PREFS.noiseRings = s.noiseRings;
  DISPLAY_PREFS.highContrast = s.highContrast;
  DISPLAY_PREFS.visualStyle = s.visualStyle;
  DISPLAY_PREFS.barks = s.barks;
  DISPLAY_PREFS.barkLog = s.barkLog;
  DISPLAY_PREFS.reduceMotion = s.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('dev-tools-off', !s.devTools);
}

/** Short vibration on a casualty, if enabled and supported. */
export function vibrateCasualty(): void {
  if (!loadUiSettings().vibrateOnCasualty) return;
  try {
    navigator.vibrate?.(CASUALTY_VIBRATION_MS);
  } catch {
    // unsupported
  }
}
