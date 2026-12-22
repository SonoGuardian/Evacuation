import { getRole } from '../../data/roles';
import { RUN, SURVIVOR_NAMES } from '../../data/run';
import { STARTING_SQUAD } from '../../data/soldiers';
import { applyCallsigns } from './rename';
import { type Resources, ammoResource } from '../../data/resources';
import { WEAPONS, type WeaponId, getWeapon } from '../../data/weapons';
import { generateLook } from '../look';
import { computeEffectiveStats } from '../stats';
import { pick } from './seed';
import { newSoldierFields } from './soldierGen';
import { emptyRecord } from './record';
import { addEvents, recordEvent } from './serviceRecord';
import type { RunState, SoldierState } from './types';

export function weaponOf(s: SoldierState): WeaponId {
  return getRole(s.role).weaponId;
}

/**
 * The starting four from src/data/soldiers.ts: full HP, full loadout, rank 0. Attributes, traits and
 * background are rolled from the run seed (TASK 11a).
 */
export function startingRoster(runSeed = 'start', callsigns: Readonly<Record<string, string>> = {}): SoldierState[] {
  const named = applyCallsigns(STARTING_SQUAD, callsigns);
  return named.map((def, i) => {
    const role = getRole(def.roleId);
    const weapon = getWeapon(role.weaponId);
    return fullHealth({
      id: i + 1,
      name: `${def.firstName} ${def.lastName}`,
      callsign: def.callsign,
      ...(def.callsign !== STARTING_SQUAD[i].callsign ? { defaultCallsign: STARTING_SQUAD[i].callsign } : {}),
      role: def.roleId,
      hp: role.maxHp,
      maxHp: role.maxHp,
      ammo: { loaded: weapon.magazine, spare: weapon.spareMagazines },
      kills: 0,
      missions: 0,
      look: def.look,
      ...newSoldierFields(runSeed, i + 1, def.roleId),
      record: addEvents(emptyRecord(), [recordEvent('joined', 0, null)]),
    });
  });
}

/** Max HP from effective stats (attributes, rank, traits, gear); HP to full. */
function fullHealth(s: SoldierState): SoldierState {
  const maxHp = computeEffectiveStats(s).stats.maxHp;
  return { ...s, maxHp, hp: maxHp };
}

/**
 * Recompute max HP after something changed it (promotion, armour, TASK 11). Damage taken is kept:
 * HP moves by the same amount as max HP, never below 1 or above the new max.
 */
export function refreshMaxHp(s: SoldierState): SoldierState {
  const maxHp = computeEffectiveStats(s).stats.maxHp;
  if (maxHp === s.maxHp) return s;
  return { ...s, maxHp, hp: Math.max(1, Math.min(maxHp, s.hp + maxHp - s.maxHp)) };
}


/** A rescued survivor: seeded name/role, `survivorHpPct` HP, no ammo (the reserve top-up arms them). */
export function makeSurvivor(run: RunState, ...seedParts: readonly (string | number)[]): SoldierState {
  const roles = ['assault', 'marksman', 'medic'] as const;
  const role = pick(roles, run.seed, 'survivor-role', ...seedParts);
  const taken = new Set([...run.roster, ...run.fallen.map((f) => f.soldier)].map((s) => s.callsign));
  const free = SURVIVOR_NAMES.callsigns.filter((c) => !taken.has(c));
  const id = nextSoldierId(run);
  const base: SoldierState = {
    id,
    name: `${pick(SURVIVOR_NAMES.first, run.seed, 'survivor-first', ...seedParts)} ${pick(SURVIVOR_NAMES.last, run.seed, 'survivor-last', ...seedParts)}`,
    callsign: pick(free.length > 0 ? free : SURVIVOR_NAMES.callsigns, run.seed, 'survivor-callsign', ...seedParts),
    role,
    hp: 0,
    maxHp: 0,
    ammo: { loaded: 0, spare: 0 },
    kills: 0,
    missions: 0,
    look: generateLook(run.seed, id, true),
    ...newSoldierFields(run.seed, id, role),
  };
  const maxHp = computeEffectiveStats(base).stats.maxHp;
  const joinedAt = run.log.filter((e) => e.type === 'mission').length;
  const record = addEvents(base.record, [recordEvent('recruited', joinedAt, run.position.nodeId)]);
  return { ...base, maxHp, hp: Math.round(maxHp * RUN.survivorHpPct), record };
}

export function nextSoldierId(run: RunState): number {
  const ids = [...run.roster, ...run.fallen.map((f) => f.soldier)].map((s) => s.id);
  return Math.max(0, ...ids) + 1;
}

export function heal(s: SoldierState, pct: number): SoldierState {
  return { ...s, hp: Math.min(s.maxHp, s.hp + Math.round(s.maxHp * pct)) };
}

/**
 * Before a mission: for each weapon class, hand out reserve magazines one at a time, round-robin in
 * roster order, to soldiers below their cap. An empty soldier first gets a loaded magazine, then spares
 * up to the weapon's `spareMagazines`. Never creates ammo: every magazine comes from the reserve.
 */
export function topUpAmmo(
  roster: readonly SoldierState[],
  reserve: Readonly<Resources>,
): { roster: SoldierState[]; reserve: Resources } {
  const out = roster.map((s) => ({ ...s, ammo: { ...s.ammo } }));
  const left = { ...reserve };
  for (const weaponId of Object.keys(WEAPONS) as WeaponId[]) {
    const id = ammoResource(weaponId);
    const weapon = getWeapon(weaponId);
    const users = out.filter((s) => weaponOf(s) === weaponId);
    let gave = true;
    while (left[id] > 0 && gave) {
      gave = false;
      for (const s of users) {
        if (left[id] === 0) break;
        if (s.ammo.loaded === 0) s.ammo.loaded = weapon.magazine;
        else if (s.ammo.spare < weapon.spareMagazines) s.ammo.spare++;
        else continue;
        left[id]--;
        gave = true;
      }
    }
  }
  return { roster: out, reserve: left };
}

/** True if this soldier starts a mission below the loadout cap. */
export function belowCap(s: SoldierState): boolean {
  const w = getWeapon(weaponOf(s));
  return s.ammo.loaded === 0 || s.ammo.spare < w.spareMagazines;
}

/** Ammo as a fraction of the full loadout (loaded + spares), averaged over the roster. 0..1. */
export function ammoPct(roster: readonly SoldierState[]): number {
  if (roster.length === 0) return 0;
  let sum = 0;
  for (const s of roster) {
    const w = getWeapon(weaponOf(s));
    sum += (s.ammo.loaded + s.ammo.spare * w.magazine) / (w.magazine * (1 + w.spareMagazines));
  }
  return sum / roster.length;
}

export function hpPct(roster: readonly SoldierState[]): number {
  if (roster.length === 0) return 0;
  return roster.reduce((a, s) => a + s.hp / s.maxHp, 0) / roster.length;
}
