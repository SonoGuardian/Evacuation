import { DEV_TOOLS } from '../../data/dev';
import { AUTOPAUSE_OPTIONS } from '../../data/autopause';
import type { BarkSetting } from '../../data/barks';
import type { UiScale, VisualStyleSetting } from '../../data/uiSettings';
import { t } from '../../i18n/en';
import type { SimController } from '../../sim/controller';
import { sectionTitle } from '../components/card';
import { openSheet } from '../components/sheet';
import { uiButton } from '../components/button';
import { toast } from '../components/toast';
import { HINTS_KEY } from '../../data/uiSettings';
import { el } from '../dom';
import { openSquadSetup } from './squadSetup';
import { confirmDialog } from '../components/confirmDialog';
import { resetBase } from '../base/baseStore';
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

/** A labelled group of radio options (segmented control). */
function segmented<K extends string>(legend: string, name: string, keys: readonly K[], labels: Record<K, string>, current: K, onPick: (k: K) => void): HTMLElement {
  const box = el('fieldset', 'ui-segmented');
  box.append(el('legend', '', legend));
  for (const k of keys) {
    const lab = el('label', 'ui-segmented__opt');
    const r = el('input');
    r.type = 'radio';
    r.name = name;
    r.checked = current === k;
    r.addEventListener('change', () => onPick(k));
    lab.append(r, el('span', '', labels[k]));
    box.append(lab);
  }
  return box;
}

/** Settings: UI scale, motion, abandon confirm, noise rings, vibration, contrast, auto-pause. */
export function openSettings(controller: SimController | null = null): void {
  const S = t.help.settings;
  const s = loadUiSettings();
  const body = el('div', 'ui-settings');

  const scale = segmented<UiScale>(S.uiScale, 'ui-scale', ['S', 'M', 'L'], S.scales, s.uiScale, (k) => {
    s.uiScale = k;
    saveUiSettings(s);
  });
  body.append(scale, el('p', 'ui-hint', S.uiScaleHint));
  body.append(
    segmented<VisualStyleSetting>(S.visualStyle, 'visual-style', ['grim', 'original'], S.visualStyles, s.visualStyle, (v) => {
      s.visualStyle = v;
      saveUiSettings(s);
    }),
    el('p', 'ui-hint', S.visualStyleHint),
    segmented<BarkSetting>(S.barks, 'barks', ['off', 'important', 'all'], S.barkModes, s.barks, (v) => {
      s.barks = v;
      saveUiSettings(s);
    }),
    el('p', 'ui-hint', S.barksHint),
  );

  const set = <K extends 'reduceMotion' | 'confirmAbandon' | 'noiseRings' | 'vibrateOnCasualty' | 'highContrast' | 'devTools' | 'barkLog' | 'shelterAnimations' | 'shelterListView' | 'inventoryHaptics'>(k: K) => (on: boolean) => {
    s[k] = on;
    saveUiSettings(s);
  };
  body.append(
    toggleRow(S.reduceMotion, s.reduceMotion, set('reduceMotion'), S.reduceMotionHint),
    toggleRow(S.highContrast, s.highContrast, set('highContrast'), S.highContrastHint),
    toggleRow(S.barkLog, s.barkLog, set('barkLog')),
    toggleRow(S.shelterAnimations, s.shelterAnimations, set('shelterAnimations'), S.shelterAnimationsHint),
    toggleRow(S.shelterListView, s.shelterListView, set('shelterListView'), S.shelterListViewHint),
    toggleRow(S.inventoryHaptics, s.inventoryHaptics, set('inventoryHaptics'), S.inventoryHapticsHint),
    toggleRow(S.noiseRings, s.noiseRings, set('noiseRings'), S.noiseRingsHint),
    toggleRow(S.confirmAbandon, s.confirmAbandon, set('confirmAbandon')),
    toggleRow(S.vibrate, s.vibrateOnCasualty, set('vibrateOnCasualty'), S.vibrateHint),
    ...(DEV_TOOLS.enabled ? [toggleRow(S.devTools, s.devTools, set('devTools'), S.devToolsHint)] : []),
  );

  body.append(
    sectionTitle(t.squad.setup.title),
    uiButton({ label: t.squad.setup.open, variant: 'secondary', onPress: () => openSquadSetup({ mode: 'settings' }) }).el,
    el('p', 'ui-hint', t.squad.setup.openHint),
  );
  const B = t.base.reset;
  body.append(
    uiButton({
      label: B.button,
      variant: 'secondary',
      onPress: () => confirmDialog({ title: B.title, message: B.message, confirmLabel: B.confirm, cancelLabel: B.cancel, danger: true, onConfirm: () => (resetBase(), toast(B.done)) }),
    }).el,
    el('p', 'ui-hint', B.hint),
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
