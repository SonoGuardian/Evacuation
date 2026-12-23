import { BASE } from '../../data/base';
import { createBase, parseBase } from '../../sim/base/base';
import type { BaseState } from '../../sim/base/types';

/** Result of reading the stored shelter: the base, and whether a broken save had to be dropped. */
export interface BaseLoad {
  base: BaseState;
  discarded: boolean;
}

/** Dev fixtures (TASK 14h): an in-memory base that loads and saves without touching the player's save. */
let sandbox: BaseState | null = null;

export function useSandboxBase(base: BaseState): void {
  sandbox = base;
}

/** A fresh base seed (made by the UI once, outside the sim). */
export function newBaseSeed(): string {
  return `base-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * Read the shelter (13a). No base yet: create one with the starting values. Corrupt or mismatched
 * data: discard it, start fresh and report it once (the caller shows a notice).
 */
export function loadBase(): BaseLoad {
  if (sandbox) return { base: sandbox, discarded: false };
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BASE.saveKey);
  } catch {
    return { base: createBase(newBaseSeed()), discarded: false };
  }
  if (raw) {
    try {
      const base = parseBase(JSON.parse(raw));
      if (base) return { base, discarded: false };
    } catch {
      // fall through: corrupt JSON
    }
  }
  const base = createBase(newBaseSeed());
  saveBase(base);
  return { base, discarded: raw !== null };
}

export function saveBase(base: BaseState): void {
  if (sandbox) {
    sandbox = base;
    return;
  }
  try {
    localStorage.setItem(BASE.saveKey, JSON.stringify(base));
  } catch {
    // session only
  }
}

/** Settings -> Reset base: wipe the shelter; the next load creates a new one. */
export function resetBase(): void {
  if (sandbox) {
    sandbox = createBase(newBaseSeed());
    return;
  }
  try {
    localStorage.removeItem(BASE.saveKey);
  } catch {
    // nothing stored
  }
}
