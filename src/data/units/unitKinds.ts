import type { RoleId } from '../roles';
import type { ZombieTypeId } from '../zombies';

/**
 * Unit kinds for art (TASK 10c). Brute and Screamer are placeholders: the mapping format already
 * accepts them, and they draw procedurally once the zombie types exist.
 */
export type UnitKind = `soldier.${RoleId}` | 'zombie.walker' | 'zombie.runner' | 'zombie.brute' | 'zombie.screamer';

export const UNIT_KINDS: readonly UnitKind[] = ['soldier.assault', 'soldier.marksman', 'soldier.medic', 'zombie.walker', 'zombie.runner', 'zombie.brute', 'zombie.screamer'];

export interface UnitKindDef {
  /** Size relative to the 0.9-tile footprint. */
  scale: number;
  /** Procedural posture: how far the body leans into its facing (tiles), and shoulder width factor. */
  lean: number;
  shoulders: number;
  /** Arms reach forward (zombies) and how far (tiles). */
  reach: number;
  /** Plays `run` instead of `shamble` even when not chasing. */
  runs: boolean;
}

export const UNIT_ART = {
  /** Body footprint in tiles at scale 1. */
  footprint: 0.9,
  /** Most corpses kept as sprites; older ones fade (their stain decal stays). */
  maxCorpses: 80,
  /** Procedural animation: walk sway (tiles) and stride rate (cycles per second). */
  sway: 0.035,
  strideHz: 1.8,
  /** Recoil kick back along facing on a shot (tiles). */
  recoil: 0.07,
  /** Thin outline: soldiers light, zombies dark red (reads in grayscale and high contrast too). */
  outline: { soldier: 0xd8dccc, zombie: 0x5a1c18 },
  /** Corpses sit flat and dim. */
  corpseAlpha: 0.85,
} as const;

export const UNIT_KIND_DEFS: Record<UnitKind, UnitKindDef> = {
  'soldier.assault': { scale: 1, lean: 0, shoulders: 1, reach: 0, runs: false },
  'soldier.marksman': { scale: 1, lean: 0, shoulders: 0.95, reach: 0, runs: false },
  'soldier.medic': { scale: 1, lean: 0, shoulders: 0.95, reach: 0, runs: false },
  'zombie.walker': { scale: 1, lean: 0.02, shoulders: 1, reach: 0.18, runs: false },
  'zombie.runner': { scale: 0.9, lean: 0.08, shoulders: 0.82, reach: 0.24, runs: true },
  'zombie.brute': { scale: 1.4, lean: 0, shoulders: 1.25, reach: 0.12, runs: false },
  'zombie.screamer': { scale: 0.95, lean: -0.04, shoulders: 0.9, reach: 0, runs: false },
};

export function soldierKind(role: RoleId): UnitKind {
  return `soldier.${role}`;
}

export function zombieKind(type: ZombieTypeId): UnitKind {
  return `zombie.${type}`;
}

/** Role chip beside each soldier (screen px at zoom 1; offset in body radii). */
export const UNIT_CHIP = { radius: 7, offset: 0.85, textScale: 0.72 } as const;
