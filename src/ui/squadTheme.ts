import { squadColor } from '../data/squadColors';
import { DISPLAY_PREFS } from '../render/displayPrefs';
import { cssColor } from './dom';

/** Use this squad colour everywhere (TASK 12e): renderer prefs and the `--squad` CSS variable. */
export function applySquadTheme(colorId: string | undefined): void {
  const c = squadColor(colorId).color;
  DISPLAY_PREFS.squadColor = c;
  document.documentElement.style.setProperty('--squad', cssColor(c));
}
