import type { ModuleId } from '../../data/modules';
import type { ShelterViewCtx, TimeOfDay, Weather } from './shelterView';

/**
 * UI memory of the shelter view (TASK 14a/14b): which rooms are "new" and when the draft was last
 * looked at. Kept in the browser next to the base, never inside it. Dev overrides live in memory only.
 */
const KEY = 'evacuation.shelterView.v1';

interface Stored {
  newlyBuilt: ModuleId[];
  draftSeenAt: number | null;
}

export function loadViewPrefs(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    return {
      newlyBuilt: Array.isArray(raw?.newlyBuilt) ? (raw.newlyBuilt.filter((x) => typeof x === 'string') as ModuleId[]) : [],
      draftSeenAt: typeof raw?.draftSeenAt === 'number' ? raw.draftSeenAt : null,
    };
  } catch {
    return { newlyBuilt: [], draftSeenAt: null };
  }
}

export function saveViewPrefs(p: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // session only
  }
}

/** Dev menu / fixture overrides for the cosmetic surface and the art source (not saved). */
export const SHELTER_DEV: { time?: TimeOfDay; weather?: Weather; fallbackArt: boolean } = { fallbackArt: false };

export function viewCtx(): ShelterViewCtx {
  const p = loadViewPrefs();
  return { newlyBuilt: p.newlyBuilt, draftSeenAt: p.draftSeenAt, time: SHELTER_DEV.time, weather: SHELTER_DEV.weather };
}

export function markNew(id: ModuleId): void {
  const p = loadViewPrefs();
  if (!p.newlyBuilt.includes(id)) saveViewPrefs({ ...p, newlyBuilt: [...p.newlyBuilt, id] });
}

export function markSeen(id: ModuleId): void {
  const p = loadViewPrefs();
  if (p.newlyBuilt.includes(id)) saveViewPrefs({ ...p, newlyBuilt: p.newlyBuilt.filter((x) => x !== id) });
}

export function markDraftSeen(runsStarted: number): void {
  saveViewPrefs({ ...loadViewPrefs(), draftSeenAt: runsStarted });
}
