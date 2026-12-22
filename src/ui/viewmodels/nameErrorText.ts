import { CALLSIGN_RULES, type NameError, SQUAD_NAME_RULES } from '../../data/naming';
import { t } from '../../i18n/en';

/** Readable text for a name error (callsign or squad name limits). */
export function nameErrorText(error: NameError, kind: 'callsign' | 'squad' = 'callsign'): string {
  const rules = kind === 'callsign' ? CALLSIGN_RULES : SQUAD_NAME_RULES;
  const E = t.squad.naming.errors;
  if (error === 'tooShort') return E.tooShort(rules.min);
  if (error === 'tooLong') return E.tooLong(rules.max);
  return E[error];
}
