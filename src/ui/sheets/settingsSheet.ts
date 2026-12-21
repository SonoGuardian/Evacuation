import { DEV_TOOLS } from '../../data/dev';
import { AUTOPAUSE_OPTIONS } from '../../data/autopause';
import type { UiScale } from '../../data/uiSettings';
import { t } from '../../i18n/en';
import type { SimController } from '../../sim/controller';
import { sectionTitle } from '../components/card';
import { openSheet } from '../components/sheet';
import { uiButton } from '../components/button';
import { toast } from '../components/toast';
import { HINTS_KEY } from '../../data/uiSettings';
import { el } from '../dom';
import { loadAutoPause, loadUiSettings, saveAutoPause, saveUiSettings } from '../settings';

/** A labelled checkbox row with an optional hint (44px target). */
export function toggleRow(label: string, checked: boolean, onChange: (on: boolean) => void, hint?: string): HTMLElement {
  const row = el('label', 'ui-toggle');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  const text = el('span', 'ui-toggle__text');
  text.append(el('span', '', label));
  if (hint) text.append(el('small', '', hint));
  row.append(input, text);
  return row;
}

/** Settings: UI scale, motion, abandon confirm, noise rings, vibration, contrast, auto-pause. */
export function openSettings(controller: SimController | null = null): void {
  const S = t.help.settings;
  const s = loadUiSettings();
  const body = el('div', 'ui-settings');

  const scale = el('fieldset', 'ui-segmented');
  scale.append(el('legend', '', S.uiScale));
  for (const k of ['S', 'M', 'L'] as UiScale[]) {
    const lab = el('label', 'ui-segmented__opt');
    const r = el('input');
    r.type = 'radio';
    r.name = 'ui-scale';
    r.checked = s.uiScale === k;
    r.addEventListener('change', () => {
      s.uiScale = k;
      saveUiSettings(s);
    });
    lab.append(r, el('span', '', S.scales[k]));
    scale.append(lab);
  }
  body.append(scale, el('p', 'ui-hint', S.uiScaleHint));

  const set = <K extends 'reduceMotion' | 'confirmAbandon' | 'noiseRings' | 'vibrateOnCasualty' | 'highContrast' | 'devTools'>(k: K) => (on: boolean) => {
    s[k] = on;
    saveUiSettings(s);
  };
  body.append(
    toggleRow(S.reduceMotion, s.reduceMotion, set('reduceMotion'), S.reduceMotionHint),
    toggleRow(S.highContrast, s.highContrast, set('highContrast'), S.highContrastHint),
    toggleRow(S.noiseRings, s.noiseRings, set('noiseRings'), S.noiseRingsHint),
    toggleRow(S.confirmAbandon, s.confirmAbandon, set('confirmAbandon')),
    toggleRow(S.vibrate, s.vibrateOnCasualty, set('vibrateOnCasualty'), S.vibrateHint),
    ...(DEV_TOOLS.enabled ? [toggleRow(S.devTools, s.devTools, set('devTools'), S.devToolsHint)] : []),
  );

  body.append(sectionTitle(S.autoPause));
  const ap = controller?.autoPause ?? loadAutoPause();
  for (const type of AUTOPAUSE_OPTIONS) {
    body.append(
      toggleRow(t.autoPause.labels[type], ap[type], (on) => {
        ap[type] = on;
        if (controller) controller.autoPause = ap;
        saveAutoPause(ap);
      }),
    );
  }
  const reset = uiButton({
    label: S.resetHints,
    variant: 'secondary',
    onPress: () => {
      try {
        localStorage.removeItem(HINTS_KEY);
      } catch {
        // nothing stored
      }
      toast(S.hintsReset);
    },
  });
  body.append(reset.el);
  openSheet(S.title, body);
}
