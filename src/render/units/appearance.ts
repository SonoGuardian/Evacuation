import { ZOMBIES } from '../../data/zombies';
import { type UnitKind, soldierKind, zombieKind } from '../../data/units/unitKinds';
import type { WeaponId } from '../../data/weapons';
import type { RoleId } from '../../data/roles';
import type { Unit, Zombie } from '../../sim/unit';
import { ROLE_COLORS, ZOMBIE_STYLES } from '../palette';
import type { BodyColors, Headgear, RoleGear, SoldierBody, WeaponShape, ZombieBody } from './bodyPainter';

/** Everything that decides how one unit looks except its pose. `key` is unique per distinct look. */
export type UnitAppearance =
  | { kind: UnitKind; key: string; soldier: Omit<SoldierBody, 'pose'>; zombie?: undefined; scale?: number }
  | { kind: UnitKind; key: string; zombie: Omit<ZombieBody, 'pose'>; soldier?: undefined; scale?: number };

export const ROLE_GEAR: Record<RoleId, RoleGear> = { assault: 'vest', marksman: 'scope', medic: 'pack' };
const WEAPON_SHAPE: Record<WeaponId, WeaponShape> = { rifle: 'rifle', dmr: 'dmr', pdw: 'pdw' };

/** Pre-look default (TASK 10c): role-coloured accent on a dark uniform, helmet. */
export function defaultSoldierColors(role: RoleId): BodyColors {
  return { skin: 0xc09a7c, hair: 0x3a2c22, uniform: 0x4a4f42, accent: ROLE_COLORS[role], gear: 0x1c1e20 };
}

export function soldierAppearance(u: Unit, colors: BodyColors = defaultSoldierColors(u.roleId), headgear: Headgear = 'helmet', lookKey = 'default', hairStyle = 0): UnitAppearance {
  return {
    kind: soldierKind(u.roleId),
    key: `${lookKey}:${u.roleId}:${u.weaponId}`,
    soldier: { colors, headgear, hairStyle, gear: ROLE_GEAR[u.roleId], weapon: WEAPON_SHAPE[u.weaponId] },
  };
}

export function defaultZombieColors(z: Zombie): BodyColors {
  const s = ZOMBIE_STYLES[z.type];
  return { skin: 0x8c937c, hair: 0x2b2a24, uniform: s.body, accent: s.dark, gear: s.dark };
}

export function zombieAppearance(z: Zombie, colors: BodyColors = defaultZombieColors(z), torn = false, variantKey = 'default', scale = 1): UnitAppearance {
  return { kind: zombieKind(z.type in ZOMBIES ? z.type : 'walker'), key: `${variantKey}:${z.type}`, zombie: { colors, torn }, scale };
}
