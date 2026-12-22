import { SQUAD_NAME_RULES } from '../../data/naming';
import { squadColor } from '../../data/squadColors';
import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { applySquadTheme } from '../squadTheme';
import { loadSquadPrefs, saveSquadPrefs, type SquadPrefs } from '../squadPrefs';
import { squadSetupVM, withCallsign, withSquadColor, withSquadName } from '../viewmodels/squadSetupVM';
import { openRenameSheet } from './renameSheet';
import { paintSquadPreview } from './squadPreview';

export interface SquadSetupOptions {
  /** 'newRun' shows Start run; 'settings' shows Save. */
  mode: 'newRun' | 'settings';
  /** New run: start it with the saved prefs. */
  onStart?: () => void;
}

/**
 * Squad setup (TASK 12e): name, colour swatches with a live preview on asphalt, grass and fog, and
 * the four soldiers with rename. Changes are saved to `evacuation.squad.v1` as they are made (valid
 * input only); the next run and single missions use them.
 */
export function openSquadSetup(o: SquadSetupOptions): void {
  const S = t.squad.setup;
  let prefs: SquadPrefs = loadSquadPrefs();
  let typed: string | undefined;
  const body = el('div', 'squad-setup');
  const handle = openSheet(S.title, body);
  handle.el.classList.add('ui-sheet--squad');

  const commit = (next: SquadPrefs) => {
    prefs = next;
    saveSquadPrefs(prefs);
    applySquadTheme(prefs.squad.colorId);
  };

  const render = () => {
    const vm = squadSetupVM(prefs, typed);
    const intro = el('p', 'ui-hint', S.intro);
    const nameLabel = el('label', 'rename-label', S.name);
    const input = el('input', 'rename-input');
    input.id = 'squad-name';
    nameLabel.htmlFor = input.id;
    input.value = vm.name;
    input.maxLength = SQUAD_NAME_RULES.max * 2;
    input.autocomplete = 'off';
    const err = el('p', 'rename-msg ui-hint', vm.nameError ?? '');
    err.classList.toggle('is-error', !!vm.nameError);
    err.setAttribute('aria-live', 'polite');
    input.setAttribute('aria-invalid', String(!!vm.nameError));
    input.addEventListener('input', () => {
      typed = input.value;
      const next = squadSetupVM(prefs, typed);
      err.textContent = next.nameError ?? '';
      err.classList.toggle('is-error', !!next.nameError);
      input.setAttribute('aria-invalid', String(!!next.nameError));
      if (!next.nameError) commit(withSquadName(prefs, typed));
    });

    const swatches = el('div', 'squad-swatches');
    swatches.setAttribute('role', 'radiogroup');
    swatches.setAttribute('aria-label', S.color);
    for (const s of vm.swatches) {
      const b = el('button', 'squad-swatch');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(s.selected));
      b.setAttribute('aria-label', s.label);
      b.title = s.label;
      b.style.setProperty('--swatch', s.css);
      b.addEventListener('click', () => {
        commit(withSquadColor(prefs, s.id));
        render();
      });
      swatches.append(b);
    }

    const preview = el('canvas', 'squad-preview');
    preview.setAttribute('aria-hidden', 'true');
    paintSquadPreview(preview, squadColor(vm.colorId).color, [S.grounds.asphalt, S.grounds.grass, S.grounds.fog]);

    const list = el('ul', 'squad-setup-list');
    for (const s of vm.soldiers) {
      const li = el('li', 'squad-setup-soldier');
      li.append(el('strong', '', s.callsign), el('span', 'muted', s.role));
      li.append(
        uiButton({
          label: t.squad.rename.button(s.callsign),
          icon: 'pencil',
          variant: 'icon',
          onPress: () =>
            openRenameSheet({
              current: s.callsign,
              original: s.original,
              others: s.others,
              onSave: (callsign) => {
                commit(withCallsign(prefs, s.defId, callsign));
                render();
              },
            }),
        }).el,
      );
      list.append(li);
    }

    const actions = el('div', 'rename-actions');
    if (o.mode === 'newRun') {
      actions.append(
        uiButton({ label: S.start, variant: 'primary', onPress: () => (handle.close(), o.onStart?.()) }).el,
        uiButton({ label: S.back, variant: 'secondary', onPress: () => handle.close() }).el,
      );
    } else {
      actions.append(uiButton({ label: S.save, variant: 'primary', onPress: () => handle.close() }).el);
    }
    body.replaceChildren(
      intro,
      nameLabel,
      input,
      err,
      el('h3', 'ui-section-title', S.color),
      swatches,
      el('p', 'ui-hint', S.preview),
      preview,
      el('h3', 'ui-section-title', S.soldiers),
      list,
      actions,
    );
  };
  render();
}
