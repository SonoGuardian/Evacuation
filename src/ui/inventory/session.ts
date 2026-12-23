import type { CellVM } from './cellView';
import { type InvModel, type Move, type MoveCheck, sameLoc } from './model';
import { IDLE, type History, type TransferState, cancel, history, pick, place, push, quickTarget, redoH, undoH } from './transfer';

/**
 * One inventory editing session (TASK 15c): the model with undo/redo, the current pick and the
 * last refusal. Screens render from it and call these methods; nothing here touches the DOM.
 */
export interface InvSession {
  model(): InvModel;
  pick(): TransferState;
  lastRefusal(): string | null;
  /** Tap on a cell: pick it, or place the current pick there. */
  tap(c: CellVM, amountFor?: (c: CellVM) => number): void;
  /** Double tap: move to the best place for the current soldier. */
  quick(c: CellVM, current: number): boolean;
  /** Drag from one cell onto another. */
  drop(from: CellVM, to: CellVM): boolean;
  move(m: Move): MoveCheck;
  cancel(): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  reset(m: InvModel): void;
  /** Replace the model as one undoable step (Auto-fill, presets, Clear soldier). */
  replace(m: InvModel): void;
}

export function invSession(start: InvModel, changed: (s: InvSession) => void, maxOf: (c: CellVM) => number = (c) => c.count ?? 1): InvSession {
  let h: History<InvModel> = history(start);
  let tr: TransferState = IDLE;
  let refusal: string | null = null;
  const commit = (m: Move): MoveCheck => {
    const c = h.present.check(m);
    refusal = c.ok ? null : c.reason ?? null;
    if (c.ok) h = push(h, h.present.apply(m));
    return c;
  };
  const s: InvSession = {
    model: () => h.present,
    pick: () => tr,
    lastRefusal: () => refusal,
    tap(c, amountFor) {
      refusal = null;
      if (tr.mode === 'idle') {
        if (c.entry && c.state !== 'locked') tr = pick(c.loc, c.entry, maxOf(c), amountFor ? amountFor(c) : 1);
      } else if (c.entry && sameCell(tr, c)) {
        tr = cancel();
      } else {
        const r = place(tr, c.loc, h.present);
        if (r.move) h = push(h, h.present.apply(r.move));
        refusal = r.check && !r.check.ok ? r.check.reason ?? null : null;
        tr = r.state;
      }
      changed(s);
    },
    quick(c, current) {
      if (!c.entry) return false;
      const to = quickTarget(c.loc, c.entry, 1, current, h.present);
      tr = IDLE;
      const ok = to ? commit({ entry: c.entry, from: c.loc, to, amount: 1 }).ok : false;
      changed(s);
      return ok;
    },
    drop(from, to) {
      if (!from.entry) return false;
      tr = IDLE;
      const ok = commit({ entry: from.entry, from: from.loc, to: to.loc, amount: 1 }).ok;
      changed(s);
      return ok;
    },
    move(m) {
      tr = IDLE;
      const c = commit(m);
      changed(s);
      return c;
    },
    cancel() {
      tr = cancel();
      refusal = null;
      changed(s);
    },
    undo() {
      h = undoH(h);
      tr = IDLE;
      changed(s);
    },
    redo() {
      h = redoH(h);
      tr = IDLE;
      changed(s);
    },
    canUndo: () => h.past.length > 0,
    canRedo: () => h.future.length > 0,
    replace(m) {
      if (m !== h.present) h = push(h, m);
      tr = IDLE;
      refusal = null;
      changed(s);
    },
    reset(m) {
      h = history(m);
      tr = IDLE;
      refusal = null;
      changed(s);
    },
  };
  return s;
}

function sameCell(tr: Extract<TransferState, { mode: 'picked' }>, c: CellVM): boolean {
  return !!c.entry && sameLoc(tr.from, c.loc) && tr.entry.kind === c.entry.kind && tr.entry.id === c.entry.id;
}
