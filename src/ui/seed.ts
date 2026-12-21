import { seedFromString } from '../sim/rng';

/** A fresh map seed (browser randomness is fine here; the sim itself stays seeded). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
}

/** Digits are used as-is; any other text is hashed to a seed. Empty = null. */
export function parseSeed(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  return /^\d+$/.test(text) ? Number(text) >>> 0 : seedFromString(text);
}

export function urlSeed(params = new URLSearchParams(window.location.search)): number | null {
  return parseSeed(params.get('seed') ?? '');
}
