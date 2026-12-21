/**
 * Seed derivation for the run layer: a pure FNV-1a hash of the run seed and any parts.
 * The run never stores a stateful RNG; every roll derives its own seed from what it is about.
 */
export function deriveSeed(runSeed: string, ...parts: readonly (string | number)[]): number {
  let h = 0x811c9dc5;
  const text = [runSeed, ...parts].join('|');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Final avalanche (murmur3 fmix32) so nearby inputs ("1", "2") give unrelated outputs.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A deterministic number in [0, 1) for a named roll. */
export function roll(runSeed: string, ...parts: readonly (string | number)[]): number {
  return deriveSeed(runSeed, ...parts) / 0x100000000;
}

/** Pick one item deterministically. */
export function pick<T>(items: readonly T[], runSeed: string, ...parts: readonly (string | number)[]): T {
  return items[Math.floor(roll(runSeed, ...parts) * items.length)];
}
