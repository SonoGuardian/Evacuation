import { CALLSIGN_RULES, type NameError, SQUAD_NAME_RULES } from '../../data/naming';

export type NameCheck = { ok: true; value: string } | { ok: false; error: NameError };

const ALLOWED = /^[\p{L}\p{N} '-]+$/u;

/** Trim and collapse inner whitespace to single spaces. */
export function normalizeName(input: string): string {
  return input.trim().replace(/\s+/gu, ' ');
}

function checkName(input: string, limits: { min: number; max: number }, existing: readonly string[]): NameCheck {
  const value = normalizeName(input);
  const len = [...value].length;
  if (len < limits.min) return { ok: false, error: 'tooShort' };
  if (len > limits.max) return { ok: false, error: 'tooLong' };
  if (!ALLOWED.test(value)) return { ok: false, error: 'badChars' };
  const lower = value.toLocaleLowerCase();
  if (existing.some((e) => normalizeName(e).toLocaleLowerCase() === lower)) return { ok: false, error: 'taken' };
  return { ok: true, value };
}

/**
 * A callsign (TASK 12d): 2-12 characters after trimming, letters/digits/space/hyphen/apostrophe,
 * unique in the squad ignoring case (`existing` = everyone else's callsign, the fallen included).
 */
export function validateCallsign(input: string, existing: readonly string[]): NameCheck {
  return checkName(input, CALLSIGN_RULES, existing);
}

/** A squad name (TASK 12e): 2-16 characters, same character rules, no uniqueness. */
export function validateSquadName(input: string): NameCheck {
  return checkName(input, SQUAD_NAME_RULES, []);
}
