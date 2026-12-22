/**
 * Soldier looks (TASK 10d): palettes and options a SoldierLook indexes into. Plain data; the look itself
 * is stored in the run save and the world, and TASK 11 portraits draw from it too.
 */
export type Headgear = 'none' | 'cap' | 'helmet' | 'beanie' | 'bandana';

export interface SoldierLook {
  /** Body type for packs with several (procedural: one). */
  body: number;
  skin: number;
  hair: number;
  hairStyle?: number;
  headgear: Headgear;
  /** Index into UNIFORMS (military and civilian entries). */
  uniform: number;
  /** Index into ACCENTS (the patch / vest colour). */
  accent: number;
}

export const SKIN_TONES: readonly number[] = [0xf0cfb4, 0xd9ab8a, 0xc08f6c, 0x9c6b4c, 0x7a4f36, 0x5a3a28];
export const HAIR_COLORS: readonly number[] = [0x1c1714, 0x3b2a1e, 0x6b4a2c, 0x9a7a52, 0x8a8a84, 0x5a2a1c];
export const HAIR_STYLES = 4;
export const HEADGEAR: readonly Headgear[] = ['helmet', 'cap', 'beanie', 'bandana', 'none'];

export interface UniformDef {
  color: number;
  civilian: boolean;
}

/** Uniform palettes: military first, then civilian clothing for rescued survivors. */
export const UNIFORMS: readonly UniformDef[] = [
  { color: 0x4a4f42, civilian: false },
  { color: 0x5a5a48, civilian: false },
  { color: 0x3e4650, civilian: false },
  { color: 0x5c5040, civilian: false },
  { color: 0x45483a, civilian: false },
  { color: 0x6a3a34, civilian: true },
  { color: 0x34485e, civilian: true },
  { color: 0x6e6a60, civilian: true },
  { color: 0x2e2e32, civilian: true },
  { color: 0x5e6a48, civilian: true },
  { color: 0x7a6040, civilian: true },
];

export const ACCENTS: readonly number[] = [0x7d8a5c, 0x627b8c, 0x9a6a5e, 0xa08a4a, 0x5e5e6e, 0x8a6e4e];

export const LOOKS = {
  /** Body types the procedural art has. */
  bodies: 1,
  /** Generated looks: at most this fraction of soldier pairs may look identical. */
  maxPairDuplicateRate: 0.001,
} as const;

export function militaryUniforms(): number[] {
  return UNIFORMS.flatMap((u, i) => (u.civilian ? [] : [i]));
}

export function civilianUniforms(): number[] {
  return UNIFORMS.flatMap((u, i) => (u.civilian ? [i] : []));
}
