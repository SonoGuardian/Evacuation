import type { BriefingDraft } from './briefingDraft';

/** Briefing draft in the browser (TASK 15b): kept across reloads for the same run and node. UI state, not a save. */
const KEY = 'evacuation.briefing.v1';

export function loadDraft(): BriefingDraft | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<BriefingDraft> | null;
    if (!raw || typeof raw.seed !== 'string' || typeof raw.nodeId !== 'string' || !Array.isArray(raw.moves)) return null;
    return { formation: 'free', gait: 'walk', redo: [], locked: 0, ...raw } as BriefingDraft;
  } catch {
    return null;
  }
}

export function saveDraft(d: BriefingDraft | null): void {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d));
    else localStorage.removeItem(KEY);
  } catch {
    // session only
  }
}
