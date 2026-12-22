/**
 * Deterministic cosmetic variation (TASK 9a): a hash of tile coordinates and the map seed, so the
 * same map always looks the same and screenshots are comparable. Never Math.random in render.
 */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}

/** 0 <= result < n. */
export function pick(x: number, y: number, seed: number, n: number, salt = 0): number {
  return n <= 1 ? 0 : hash2(x + salt * 7919, y - salt * 104729, seed) % n;
}

/** 0..1 */
export function unit(x: number, y: number, seed: number, salt = 0): number {
  return hash2(x + salt * 31, y + salt * 57, seed) / 4294967296;
}

/** Small deterministic generator for drawing details inside one texture. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
