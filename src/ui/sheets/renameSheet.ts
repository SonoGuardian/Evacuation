import { CALLSIGN_RULES } from '../../data/naming';
import { t } from '../../i18n/en';
import { validateCallsign } from '../../sim/run/naming';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { el } from '../dom';
import { nameErrorText } from '../viewmodels/nameErrorText';

let renameIds = 0;

export interface RenameOptions {
  current: string;
  /** The original callsign (Reset); same as current = no Reset button. */
  original: string;
  /** Everyone else's callsign, the fallen included. */
  others: readonly string[];
  onSave: (callsign: string) => void;
}

/**
 * A small sheet to change a callsign (TASK 12d): input with live validation, Save, Reset, Enter
 * saves and Esc closes. Names are only ever shown as text (textContent), never as HTML.
 */
export function openRenameSheet(o: RenameOptions): void {
  const S = t.squad.rename;
  const body = el('div', 'rename-sheet');
  const id = `rename-${++renameIds}`;
  const label = el('label', 'rename-label', S.label);
  label.htmlFor = id;
  const input = el('input', 'rename-input');
  input.id = id;
  input.value = o.current;
  input.maxLength = CALLSIGN_RULES.max * 2;
  input.autocomplete = 'off';
  input.spellcheck = false;
  const msg = el('p', 'rename-msg ui-hint', S.hint(CALLSIGN_RULES.min, CALLSIGN_RULES.max));
  msg.id = `${id}-msg`;
  msg.setAttribute('aria-live', 'polite');
  input.setAttribute('aria-describedby', msg.id);
  const save = uiButton({ label: S.save, variant: 'primary', onPress: () => commit() });
  const row = el('div', 'rename-actions');
  row.append(save.el);
  if (o.original !== o.current) {
    row.append(
      uiButton({
        label: S.reset(o.original),
        variant: 'secondary',
        onPress: () => {
          input.value = o.original;
          check();
        },
      }).el,
    );
  }
  body.append(label, input, msg, row);
  const handle = openSheet(S.title(o.current), body);
  handle.el.classList.add('ui-sheet--small');

  function check(): string | null {
    const r = validateCallsign(input.value, o.others);
    input.setAttribute('aria-invalid', String(!r.ok));
    msg.classList.toggle('is-error', !r.ok);
    msg.textContent = r.ok ? S.hint(CALLSIGN_RULES.min, CALLSIGN_RULES.max) : nameErrorText(r.error);
    save.el.disabled = !r.ok;
    return r.ok ? r.value : null;
  }
  function commit(): void {
    const value = check();
    if (value === null) return;
    if (value !== o.current) o.onSave(value);
    handle.close();
  }
  input.addEventListener('input', check);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
  });
  check();
  requestAnimationFrame(() => {
    input.focus();
    input.select();
  });
}
