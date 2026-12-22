/** Player-chosen names (TASK 12d/12e): length limits. Allowed characters are letters, digits, space, - and '. */
export const CALLSIGN_RULES = { min: 2, max: 12 } as const;
export const SQUAD_NAME_RULES = { min: 2, max: 16 } as const;

/** Error keys, translated in `t.naming.errors`. */
export type NameError = 'tooShort' | 'tooLong' | 'badChars' | 'taken';
