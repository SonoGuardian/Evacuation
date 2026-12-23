import { DOLL_SLOTS } from '../../data/equipmentSlots';
import type { Entry, InvModel, Loc, Move, MoveCheck } from './model';

/**
 * Transfer controller (TASK 15c), a pure state machine shared by tap and drag:
 * - select-then-target: `pick` a cell (valid targets can be listed), `place` on a target, `cancel`;
 * - drag: drag start = pick, drop = place (touch starts with a long press; the DOM layer decides);
 * - double tap: `quickTarget` picks the best destination by data rules.
 */
export type TransferState = { mode: 'idle' } | { mode: 'picked'; from: Loc; entry: Entry; amount: number; max: number };

export const IDLE: TransferState = { mode: 'idle' };

export function pick(from: Loc, entry: Entry, max: number, amount = max): TransferState {
  if (max <= 0) return IDLE;
  return { mode: 'picked', from, entry, max, amount: clampAmount(amount, max) };
}

export function setAmount(s: TransferState, amount: number): TransferState {
  return s.mode === 'picked' ? { ...s, amount: clampAmount(amount, s.max) } : s;
}

export function cancel(): TransferState {
  return IDLE;
}

/** Try to place the picked stack. Refused: the state stays picked and the check carries the reason. */
export function place(s: TransferState, to: Loc, model: InvModel): { state: TransferState; move: Move | null; check: MoveCheck | null } {
  if (s.mode !== 'picked') return { state: s, move: null, check: null };
  const move: Move = { entry: s.entry, from: s.from, to, amount: s.amount };
  const check = model.check(move);
  return check.ok ? { state: IDLE, move, check } : { state: s, move: null, check };
}

/** Every location a picked stack could go to now (highlights). */
export function validTargets(s: TransferState, model: InvModel, candidates: readonly Loc[]): Loc[] {
  if (s.mode !== 'picked') return [];
  return candidates.filter((to) => model.check({ entry: s.entry, from: s.from, to, amount: s.amount }).ok);
}

/** All places in a model: base (Prepare only), the squad pack, each soldier's pack and doll slots. */
export function allLocations(model: InvModel): Loc[] {
  const out: Loc[] = [];
  if (model.baseResources()) out.push({ kind: 'base' });
  out.push({ kind: 'squad' });
  model.soldiers().forEach((_, index) => {
    out.push({ kind: 'soldier', index });
    for (const d of DOLL_SLOTS) out.push({ kind: 'slot', index, slot: d.id });
  });
  return out;
}

/**
 * Quick move (double tap), data rules: from base storage -> the current soldier (a doll slot for
 * gear, their pack for ammo) -> the squad pack; from a soldier or the squad -> back toward base
 * storage (Prepare) or the squad pack (run). The first target that accepts the whole stack wins.
 */
export function quickTarget(from: Loc, entry: Entry, amount: number, current: number, model: InvModel): Loc | null {
  const own: Loc[] = entry.kind === 'item' ? DOLL_SLOTS.map((d) => ({ kind: 'slot', index: current, slot: d.id }) as Loc) : [{ kind: 'soldier', index: current }];
  const order: Loc[] =
    from.kind === 'base'
      ? [...own, { kind: 'squad' }]
      : from.kind === 'squad'
        ? [...own, ...(model.baseResources() ? [{ kind: 'base' } as Loc] : [])]
        : model.baseResources()
          ? [{ kind: 'base' }, { kind: 'squad' }]
          : [{ kind: 'squad' }];
  return order.find((to) => model.check({ entry, from, to, amount }).ok) ?? null;
}

/** Stack split amounts for the Move N sheet: never 0 or negative, never over the stack. */
export function splitAmounts(count: number): { one: number; half: number; all: number } {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return { one: Math.min(1, n), half: Math.max(Math.min(1, n), Math.floor(n / 2)), all: n };
}

export function clampAmount(amount: number, max: number): number {
  const m = Math.max(0, Math.floor(Number.isFinite(max) ? max : 0));
  const a = Math.floor(Number.isFinite(amount) ? amount : 0);
  return Math.min(m, Math.max(m > 0 ? 1 : 0, a));
}

/** Undo history of an editor (max 20 steps back). */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const HISTORY_MAX = 20;

export function history<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export function push<T>(h: History<T>, next: T): History<T> {
  return { past: [...h.past, h.present].slice(-HISTORY_MAX), present: next, future: [] };
}

export function undoH<T>(h: History<T>): History<T> {
  const prev = h.past[h.past.length - 1];
  return prev === undefined ? h : { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
}

export function redoH<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  return next === undefined ? h : { past: [...h.past, h.present].slice(-HISTORY_MAX), present: next, future: rest };
}
