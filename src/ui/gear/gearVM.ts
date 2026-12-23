import { DOLL_SLOTS, type DollSlotId } from '../../data/equipmentSlots';
import type { ItemId } from '../../data/items';
import type { LoadLevel } from '../../data/load';
import { NOISE } from '../../data/noise';
import { loadLevel } from '../../sim/encumbrance';
import { soldierCapacity } from '../../sim/load';
import type { SoldierState } from '../../sim/run/types';
import { computeEffectiveStats } from '../../sim/stats';
import { t } from '../../i18n/en';
import { type CellVM, emptyCell, itemCell } from '../inventory/cellView';
import { canPlace, dollCells, dollSlotEnabled } from '../inventory/doll';
import type { InvModel } from '../inventory/model';
import type { TransferState } from '../inventory/transfer';

/** Gear screen view-model (TASK 15e): doll slots, stat strip with deltas, encumbrance. Pure. */
export interface DollSlotVM {
  id: DollSlotId;
  anchor: readonly [number, number];
  side: 'left' | 'right';
  label: string;
  cell: CellVM;
  enabled: boolean;
}

export function dollView(model: InvModel, index: number, pick: TransferState): DollSlotVM[] {
  const s = model.soldiers()[index];
  if (!s) return [];
  const cells = dollCells(s);
  return DOLL_SLOTS.map((d) => {
    const at = cells.find((c) => c.id === d.id)!;
    const loc = { kind: 'slot' as const, index, slot: d.id };
    const enabled = dollSlotEnabled(d.id);
    let cell: CellVM = at.item ? itemCell(loc, at.item, 0) : emptyCell(loc, 0, `${t.inv.slots[d.id]}: ${t.inv.cell.empty}`);
    if (!enabled) cell = { ...cell, state: 'locked', reason: t.inv.needs.head };
    if (pick.mode === 'picked' && enabled) {
      const isSource = pick.from.kind === 'slot' && pick.from.index === index && pick.from.slot === d.id;
      const v = model.check({ entry: pick.entry, from: pick.from, to: loc, amount: pick.amount });
      cell = isSource ? { ...cell, state: 'selected' } : { ...cell, state: v.ok ? 'target' : 'invalid', reason: v.ok ? undefined : v.reason };
    }
    return { id: d.id, anchor: d.anchor, side: d.side, label: t.inv.slots[d.id], cell, enabled };
  });
}

export type StatKey = 'speed' | 'noise' | 'capacity' | 'accuracy' | 'armor';
export const STAT_KEYS: readonly StatKey[] = ['speed', 'noise', 'capacity', 'accuracy', 'armor'];

export interface StatVM {
  key: StatKey;
  value: string;
  delta: string | null;
  sign: 'better' | 'worse' | 'same';
}

function raw(s: SoldierState): Record<StatKey, number> {
  const e = computeEffectiveStats(s).stats;
  return {
    speed: e.moveSpeed,
    noise: NOISE.gait.walk.stepNoiseRadius * e.stepNoiseMul,
    capacity: soldierCapacity(s),
    accuracy: e.accuracyMul * 100,
    armor: (1 - e.damageTakenMul) * 100,
  };
}

const UP: Record<StatKey, boolean> = { speed: true, noise: false, capacity: true, accuracy: true, armor: true };
const DIGITS: Record<StatKey, number> = { speed: 2, noise: 1, capacity: 1, accuracy: 0, armor: 0 };

function fmt(k: StatKey, v: number): string {
  const n = Number.isFinite(v) ? v : 0;
  return k === 'accuracy' || k === 'armor' ? `${n.toFixed(0)}%` : n.toFixed(DIGITS[k]);
}

/** Speed, noise, capacity, accuracy and armor after the current equipment, with the delta vs `committed`. */
export function statStrip(now: SoldierState, committed: SoldierState): StatVM[] {
  const a = raw(committed);
  const b = raw(now);
  return STAT_KEYS.map((key) => {
    const d = b[key] - a[key];
    const same = Math.abs(d) < 1e-6;
    const sign = same ? 'same' : d > 0 === UP[key] ? 'better' : 'worse';
    const delta = same ? null : `${d > 0 ? '+' : '−'}${fmt(key, Math.abs(d))}`;
    return { key, value: fmt(key, b[key]), delta, sign };
  });
}

export interface EncumbranceVM {
  kg: number;
  cap: number;
  level: LoadLevel;
  label: string;
}

export function soldierEncumbrance(model: InvModel, index: number): EncumbranceVM {
  const l = model.load().soldiers[index] ?? { kg: 0, cap: 0 };
  const kg = Math.round(l.kg * 10) / 10;
  const cap = Math.round(l.cap * 10) / 10;
  const level = loadLevel(l.cap > 0 ? l.kg / l.cap : 0);
  return { kg, cap, level, label: t.base.load.levels[level] };
}

/** Doll slots that take an armory item on this soldier (for "Equip…" from Storage). */
export function slotsFor(s: SoldierState, item: ItemId): DollSlotId[] {
  return DOLL_SLOTS.filter((d) => canPlace(s, d.id, item).ok).map((d) => d.id);
}
