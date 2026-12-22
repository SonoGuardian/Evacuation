import { DEFAULT_FIRE_MODE, type FireMode } from '../../data/fireModes';
import { rankDef } from '../../data/ranks';
import { t } from '../../i18n/en';
import { weaponOf } from '../../sim/run/roster';
import type { SoldierState } from '../../sim/run/types';
import { xpProgress } from '../../sim/run/xp';

/** What the sheet shows a soldier as: run roster, live in a mission, or on the memorial. */
export type SheetMode = 'run' | 'mission' | 'memorial';

/** One soldier for the sheet. `live` overrides HP/ammo during a mission. */
export interface SheetEntry {
  soldier: SoldierState;
  live?: { hp: number; maxHp: number; loaded: number; spare: number; carrying: boolean; alive: boolean; fireMode: FireMode };
  /** Memorial: where they fell ("Layer 3 mission"). */
  fallenAt?: string;
}

export interface ChipVM {
  text: string;
  tone: 'default' | 'success' | 'warning' | 'danger' | 'accent';
  /** Tap-for-description text (traits). */
  desc?: string;
}

export interface HeaderVM {
  callsign: string;
  name: string;
  role: string;
  weapon: string;
  rank: number;
  rankName: string;
  xpText: string;
  xpFill: number;
  status: ChipVM[];
  traits: ChipVM[];
}

const C = () => t.soldier.sheet.chips;

export function headerVM(e: SheetEntry): HeaderVM {
  const s = e.soldier;
  const hp = e.live?.hp ?? s.hp;
  const maxHp = e.live?.maxHp ?? s.maxHp;
  const dead = e.fallenAt !== undefined || e.live?.alive === false;
  const status: ChipVM[] = [];
  if (dead) status.push({ text: C().kia, tone: 'danger' });
  else {
    status.push({ text: C().alive, tone: 'success' });
    const lost = maxHp > 0 ? Math.round((1 - hp / maxHp) * 100) : 0;
    status.push(lost > 0 ? { text: C().wounded(lost), tone: lost >= 50 ? 'danger' : 'warning' } : { text: C().unhurt, tone: 'default' });
    if (e.live?.carrying) status.push({ text: C().carrying, tone: 'accent' });
  }
  const need = rankDef(s.rank).xpToNext;
  return {
    callsign: s.callsign,
    name: s.name,
    role: t.roles[s.role].name,
    weapon: t.weapons[weaponOf(s)],
    rank: s.rank,
    rankName: t.soldier.ranks[s.rank],
    xpText: need === null ? t.soldier.xp.maxRank : t.soldier.xp.progress(Math.floor(s.xp), need),
    xpFill: xpProgress(s),
    status,
    traits: s.traits.map((id) => {
      const [text, desc] = t.soldier.traits[id];
      return { text, desc, tone: 'default' as const };
    }),
  };
}

export interface OverviewVM {
  hp: number;
  maxHp: number;
  ammo: string;
  reserve: string | null;
  background: string;
  fireMode: FireMode;
  fireModeEditable: boolean;
}

/** Overview tab. `reserveMags` is the run reserve for this soldier's weapon (null outside runs). */
export function overviewVM(e: SheetEntry, mode: SheetMode, reserveMags: number | null): OverviewVM {
  const s = e.soldier;
  const S = t.soldier.sheet;
  return {
    hp: e.live?.hp ?? s.hp,
    maxHp: e.live?.maxHp ?? s.maxHp,
    ammo: S.ammoValue(e.live?.loaded ?? s.ammo.loaded, e.live?.spare ?? s.ammo.spare),
    reserve: reserveMags === null ? null : S.reserve(reserveMags),
    background: t.soldier.backgrounds[s.background],
    fireMode: mode === 'mission' ? (e.live?.fireMode ?? s.fireMode ?? DEFAULT_FIRE_MODE) : (s.fireMode ?? DEFAULT_FIRE_MODE),
    fireModeEditable: mode === 'run',
  };
}

/** Cycle index with wrap-around (prev/next arrows, swipe). */
export function cycle(index: number, step: number, length: number): number {
  return length <= 0 ? 0 : (((index + step) % length) + length) % length;
}
