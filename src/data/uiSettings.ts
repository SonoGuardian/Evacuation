/** UI settings (TASK 7e): defaults and the UI scale steps. Stored in the browser, UI only. */
import { BARK_SETTING_DEFAULT, type BarkSetting } from './barks';

export type UiScale = 'S' | 'M' | 'L';
/** Colour grading of the map (TASK 9b). */
export type VisualStyleSetting = 'grim' | 'original';

export interface UiSettings {
  uiScale: UiScale;
  /** Force reduced motion even if the system does not ask for it. */
  reduceMotion: boolean;
  confirmAbandon: boolean;
  noiseRings: boolean;
  /** Short vibration when a soldier dies (touch devices that support it). */
  vibrateOnCasualty: boolean;
  highContrast: boolean;
  /** Show the Dev button in missions (only when DEV_TOOLS.enabled). */
  devTools: boolean;
  visualStyle: VisualStyleSetting;
  /** Unit barks (TASK 12c): off, important lines only, or all. */
  barks: BarkSetting;
  /** Important barks also appear in the event log. */
  barkLog: boolean;
  /** Shelter view ambient and feedback animations (TASK 14d); off under reduced motion anyway. */
  shelterAnimations: boolean;
  /** Shelter opens as the TASK 13 card list instead of the cross-section (TASK 14b). */
  shelterListView: boolean;
  /** Resources pinned in Storage (TASK 15d): shown first and marked on the shelter stock strip. */
  pinnedResources: string[];
}

export const UI_SETTINGS_DEFAULTS: UiSettings = {
  uiScale: 'M',
  reduceMotion: false,
  confirmAbandon: true,
  noiseRings: true,
  vibrateOnCasualty: true,
  highContrast: false,
  devTools: true,
  visualStyle: 'grim',
  barks: BARK_SETTING_DEFAULT,
  barkLog: true,
  shelterAnimations: true,
  shelterListView: false,
  pinnedResources: [],
};

export const UI_SCALE_FACTORS: Record<UiScale, number> = { S: 0.9, M: 1, L: 1.15 };

export const UI_SETTINGS_KEY = 'evacuation.ui.v1';
export const HINTS_KEY = 'evacuation.hints.v1';
export const CASUALTY_VIBRATION_MS = 120;
