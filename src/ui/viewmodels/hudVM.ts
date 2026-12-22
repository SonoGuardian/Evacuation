import { isLogEvent } from '../../data/events';
import type { FireMode } from '../../data/fireModes';
import { HUD } from '../../data/hud';
import type { Gait } from '../../data/noise';
import { getRole } from '../../data/roles';
import { getWeapon } from '../../data/weapons';
import type { Command } from '../../sim/commands';
import type { GameEvent } from '../../sim/events';
import { type Unit, isAlive } from '../../sim/unit';

/** Pure view-models for the in-mission HUD (tested in Node, no DOM). */

export type CardStatus = 'dead' | 'queued' | 'reloading' | 'noAmmo' | 'engaging' | 'moving' | 'holding' | 'idle';
export type CardIcon = 'reloading' | 'noAmmo' | 'sneak' | 'carrying' | `fire-${FireMode}`;

export interface CardInput {
  unit: Unit;
  selected: boolean;
  queued: boolean;
  fireMode: FireMode;
  gait: Gait;
  carrying: boolean;
  /** Sim ticks since this soldier was last hit, or null if never. */
  ticksSinceHit: number | null;
  ticksPerSecond: number;
}

export interface CardState {
  dead: boolean;
  selected: boolean;
  status: CardStatus;
  hp: number;
  maxHp: number;
  hpShare: number;
  hpLow: boolean;
  rounds: number;
  magazine: number;
  spareMags: number;
  /** Filled pips (capped), plus the count that did not fit. */
  magPips: number;
  magOverflow: number;
  ammoLow: boolean;
  icons: CardIcon[];
  hit: boolean;
}

export function cardState(i: CardInput): CardState {
  const u = i.unit;
  const dead = !isAlive(u);
  const magazine = getWeapon(u.weaponId).magazine;
  const outOfAmmo = u.ammo === 0 && u.spareMags === 0 && u.reloadLeft <= 0;
  const icons: CardIcon[] = [];
  if (!dead) {
    if (u.reloadLeft > 0) icons.push('reloading');
    if (outOfAmmo) icons.push('noAmmo');
    if (i.gait === 'sneak') icons.push('sneak');
    if (i.carrying) icons.push('carrying');
    icons.push(`fire-${i.fireMode}`);
  }
  const hpShare = u.maxHp > 0 ? Math.max(0, u.hp) / u.maxHp : 0;
  return {
    dead,
    selected: i.selected && !dead,
    status: statusOf(u, i.queued, outOfAmmo),
    hp: Math.max(0, Math.ceil(u.hp)),
    maxHp: u.maxHp,
    hpShare,
    hpLow: !dead && hpShare <= HUD.lowHpShare,
    rounds: u.ammo,
    magazine,
    spareMags: u.spareMags,
    magPips: Math.min(u.spareMags, HUD.maxMagPips),
    magOverflow: Math.max(0, u.spareMags - HUD.maxMagPips),
    ammoLow: !dead && (outOfAmmo || (u.spareMags === 0 && u.ammo <= magazine * HUD.lowAmmoShare)),
    icons,
    hit: !dead && i.ticksSinceHit !== null && i.ticksSinceHit <= HUD.hitFlashSeconds * i.ticksPerSecond,
  };
}

function statusOf(u: Unit, queued: boolean, outOfAmmo: boolean): CardStatus {
  if (!isAlive(u)) return 'dead';
  if (queued) return 'queued';
  if (u.reloadLeft > 0) return 'reloading';
  if (outOfAmmo) return 'noAmmo';
  if (u.targetId !== null) return 'engaging';
  if (u.moveTarget) return 'moving';
  if (u.stance === 'hold') return 'holding';
  return 'idle';
}

export type CommandId = 'hold' | 'fire' | 'gait' | 'formation' | 'heal' | 'search';
export type CommandGroupId = 'stance' | 'movement' | 'actions';

export interface CommandBarInput {
  /** Living selected soldiers. */
  selected: readonly Unit[];
  /** Run medkits (null = unlimited, single missions). */
  medkits: number | null;
  /** A medic and a wounded target are both available for the selection. */
  canHeal: boolean;
  /** A selected soldier stands next to a known, unsearched container. */
  canSearch?: boolean;
}

export interface CommandButtonVM {
  id: CommandId;
  enabled: boolean;
}

export interface CommandGroupVM {
  id: CommandGroupId;
  buttons: CommandButtonVM[];
}

/** Only the actions valid for the selection, grouped. No selection = no groups (just "All"). */
export function commandBarVM(i: CommandBarInput): CommandGroupVM[] {
  const n = i.selected.length;
  if (n === 0) return [];
  const groups: CommandGroupVM[] = [
    { id: 'stance', buttons: [{ id: 'hold', enabled: true }, { id: 'fire', enabled: true }] },
    {
      id: 'movement',
      buttons: [{ id: 'gait', enabled: true }, ...(n > 1 ? [{ id: 'formation' as const, enabled: true }] : [])],
    },
  ];
  const hasMedic = i.selected.some((u) => getRole(u.roleId).fieldMedic);
  const actions: CommandButtonVM[] = [];
  if (i.canSearch) actions.push({ id: 'search', enabled: true });
  if (hasMedic && i.medkits !== 0) actions.push({ id: 'heal', enabled: i.canHeal });
  if (actions.length) groups.push({ id: 'actions', buttons: actions });
  return groups;
}

/** Player orders waiting for resume (dev commands are not counted). */
export function queuedOrderCount(pending: readonly Command[]): number {
  return pending.filter((c) => !c.type.startsWith('Dev')).length;
}

export interface LogLine {
  /** Seq of the newest event in the group (stable key). */
  key: number;
  /** 'Voice' = a bark copied to the log (TASK 12c). */
  type: GameEvent['type'] | 'Voice';
  text: string;
  count: number;
  /** Tick of the newest event in the group. */
  tick: number;
}

/**
 * Event log lines: consecutive events with the same text merge into one line with a count
 * ("Rook is hit ×3"). Collapsed: only events younger than maxAgeTicks, last `limit` lines.
 */
export function groupLog(
  events: readonly GameEvent[],
  textOf: (e: GameEvent) => string,
  opts: { tick: number; maxAgeTicks: number | null; limit: number },
): LogLine[] {
  const lines: LogLine[] = [];
  for (const e of events) {
    if (!isLogEvent(e.type)) continue;
    if (opts.maxAgeTicks !== null && opts.tick - e.tick > opts.maxAgeTicks) continue;
    const text = textOf(e);
    const last = lines.at(-1);
    if (last && last.type === e.type && last.text === text) {
      last.count++;
      last.key = e.seq;
      last.tick = e.tick;
    } else {
      lines.push({ key: e.seq, type: e.type, text, count: 1, tick: e.tick });
    }
  }
  return lines.slice(-opts.limit);
}
