import type { CarryState } from './load';
import type { FireMode } from '../data/fireModes';
import type { Gait } from '../data/noise';
import type { RoleId } from '../data/roles';
import type { SoldierLook } from '../data/units/looks';
import type { EffectiveStats } from './stats';
import type { WeaponId } from '../data/weapons';
import type { IdleMode, ZombieTypeId } from '../data/zombies';
import type { SearchState } from './search';
import type { TilePos, Vec2 } from './types';

/** How a unit behaves when it has no move order. HoldPosition is a stub until abilities exist. */
export type Stance = 'normal' | 'hold';

/** Anything that walks along a tile path. */
export interface Mover {
  pos: Vec2;
  /** Remaining tiles to walk through, next one first. Empty when idle. */
  path: TilePos[];
  /** Final destination of the current move, or null when idle. */
  moveTarget: TilePos | null;
  /** Tiles per second. */
  moveSpeed: number;
}

/** Anything that can be hurt. Ids are unique across soldiers and zombies. */
export interface Combatant extends Mover {
  id: number;
  hp: number;
  maxHp: number;
  /** Tick of death, or null while alive. Dead bodies stay in the world (death markers). */
  diedAt: number | null;
  /**
   * Facing (TASK 10a): 0..15 in 22.5 degree steps, 0 = east (+x), increasing clockwise on screen
   * (+y is down). Updated by stepFacing; render-only, no gameplay reads it.
   */
  facing: number;
  /** Tick it last took damage, or null (animation: hit flash). */
  lastHitTick: number | null;
}

/**
 * A soldier. Plain data only (JSON-serializable).
 * Selection is NOT stored here: it is UI state owned by src/input/.
 */
export interface Unit extends Combatant {
  /** Reference to the SoldierDef in src/data/soldiers.ts (name, callsign). */
  soldierId: string;
  roleId: RoleId;
  stance: Stance;
  weaponId: WeaponId;
  /** Rounds in the loaded magazine. */
  ammo: number;
  /** Full spare magazines. Reloading uses one; with none left the soldier can't fire once empty. */
  spareMags: number;
  /** Zombies this soldier killed in this mission. */
  kills: number;
  /** Seconds of reload left; 0 when not reloading. */
  reloadLeft: number;
  /** Seconds until the weapon can fire again. */
  cooldown: number;
  /** Enemy currently being shot at (chosen automatically or by FocusFire). */
  targetId: number | null;
  /** Player-ordered priority target. Cleared when it dies. Overrides fireMode for that target. */
  focusTargetId: number | null;
  /** Fire discipline: when the soldier shoots on their own. */
  fireMode: FireMode;
  /** Walk or sneak: speed, footstep noise and how easily idle zombies notice the soldier. */
  gait: Gait;
  /** Seconds until the next footstep sound while moving. */
  stepTimer: number;
  /** OutOfAmmo was already reported (event fires once per soldier; a refill resets it). */
  outOfAmmoReported: boolean;
  /**
   * Field medkit in progress (medics): walking to the patient (`approaching`), then channeling for
   * `left` seconds. Interrupted if the medic moves or is hit, or the patient dies.
   */
  heal: { targetId: number; approaching: boolean; left: number; hpAtStart: number } | null;
  /** Container search in progress (TASK 8c), or null. */
  search: SearchState | null;
  /** Per-order speed multiplier (formation synchronized arrival); 1 when not in a formation move. */
  orderSpeedFactor: number;
  /** Tick of its last shot, or null (animation: shoot clip, recoil). */
  lastShotTick: number | null;
  /** Appearance (TASK 10d), copied from the soldier; render-only. */
  look: SoldierLook;
  /** Effective stats for this mission (TASK 11b, computeEffectiveStats). */
  stats: EffectiveStats;
  /** Carry weight data (TASK 13c); only used when the mission tracks weight. */
  carry: CarryState;
}

export interface Zombie extends Combatant {
  type: ZombieTypeId;
  /** Soldier being chased, if any. */
  targetId: number | null;
  /** Seconds until it can strike again. */
  attackCooldown: number;
  /** Seconds until the chase path may be re-planned. */
  repathIn: number;
  /** Tile of a noise it is walking toward, or null. */
  investigate: TilePos | null;
  /** The squad has seen it at least once (Contact event fired). */
  spotted: boolean;
  /** Tick of its last successful strike on a soldier (for return fire), or null. */
  lastAttackTick: number | null;
  /** What it does while idle (TASK 8e). A sleeper that wakes becomes `standing`. */
  idle: IdleMode;
  /** Wanderers: waypoints and the precomputed tile path of each leg (leg i ends at waypoint i). */
  patrol: { waypoints: TilePos[]; legs: TilePos[][]; leg: number } | null;
  /** Seconds left before a wanderer that lost its target goes back to patrolling. */
  resumeIn: number;
  /** Where it spawned: 'street' or the building type id (TASK 10a; outfits only, no behaviour). */
  origin: string;
}

export function isAlive(c: Combatant): boolean {
  return c.diedAt === null;
}
