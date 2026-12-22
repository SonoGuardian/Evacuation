/**
 * Squad identity kept between runs and single missions (TASK 12d/12e), in localStorage
 * `evacuation.squad.v1`: callsign overrides by soldier def id and the squad name and colour.
 * A new run starts from these; a run then keeps its own copy in the run save.
 */
export const SQUAD_PREFS_KEY = 'evacuation.squad.v1';

export interface SquadPrefs {
  squad: { name?: string; colorId?: string };
  callsigns: Record<string, string>;
}

export function emptySquadPrefs(): SquadPrefs {
  return { squad: {}, callsigns: {} };
}

/** Parse stored prefs; anything malformed is dropped (validation happens where names are used). */
export function parseSquadPrefs(raw: string | null): SquadPrefs {
  const prefs = emptySquadPrefs();
  if (!raw) return prefs;
  try {
    const data = JSON.parse(raw) as { squad?: Record<string, unknown>; callsigns?: Record<string, unknown> };
    if (typeof data.squad?.name === 'string') prefs.squad.name = data.squad.name;
    if (typeof data.squad?.colorId === 'string') prefs.squad.colorId = data.squad.colorId;
    for (const [id, v] of Object.entries(data.callsigns ?? {})) if (typeof v === 'string') prefs.callsigns[id] = v;
  } catch {
    // corrupt: defaults
  }
  return prefs;
}

export function loadSquadPrefs(): SquadPrefs {
  try {
    return parseSquadPrefs(localStorage.getItem(SQUAD_PREFS_KEY));
  } catch {
    return emptySquadPrefs();
  }
}

export function saveSquadPrefs(prefs: SquadPrefs): void {
  try {
    localStorage.setItem(SQUAD_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // session only
  }
}
