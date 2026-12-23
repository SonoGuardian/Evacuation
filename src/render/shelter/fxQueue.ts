/**
 * Shelter animation queue (TASK 14e/14f). Pure: tracks what plays and for how long. Feedback
 * animations (build, upgrade, ...) never block input; departure/return are "scenes" that a tap skips.
 * With animation off every item ends at once (its end state is shown, its callback runs).
 */
export const FX_DURATION = {
  tap: 180,
  build: 600,
  upgrade: 500,
  demolish: 600,
  expand: 600,
  craft: 450,
  /** Spent-resource numbers floating up from the stock strip (DOM). */
  spend: 900,
  departure: 1500,
  return: 1500,
} as const;

export type FxKind = keyof typeof FX_DURATION;

export interface FxItem {
  key: string;
  kind: FxKind;
  cellId?: string;
  /** 0..1 progress, read by the drawer. */
  progress: number;
  elapsed: number;
  duration: number;
  /** Skippable full-screen moments (departure, return). */
  blocking: boolean;
  data?: unknown;
  onDone?: () => void;
}

export class FxQueue {
  readonly items: FxItem[] = [];

  constructor(private readonly animate: () => boolean) {}

  /** Add an item; the same key while it still plays is ignored (idempotent). Returns the item. */
  push(kind: FxKind, key: string, opts: { cellId?: string; data?: unknown; onDone?: () => void } = {}): FxItem | null {
    if (this.items.some((i) => i.key === key)) return null;
    const blocking = kind === 'departure' || kind === 'return';
    const item: FxItem = { key, kind, cellId: opts.cellId, data: opts.data, onDone: opts.onDone, progress: 0, elapsed: 0, duration: FX_DURATION[kind], blocking };
    if (!this.animate()) {
      item.progress = 1;
      item.onDone?.();
      return item;
    }
    this.items.push(item);
    return item;
  }

  /** Advance; finished items are removed and their callbacks run. */
  update(dt: number): FxItem[] {
    const done: FxItem[] = [];
    for (const i of this.items) {
      i.elapsed += this.animate() ? dt : i.duration;
      i.progress = Math.min(1, i.elapsed / i.duration);
      if (i.progress >= 1) done.push(i);
    }
    for (const i of done) this.finish(i);
    return done;
  }

  /** A tap during a blocking moment ends it; true if it did. Feedback items are never skipped by taps. */
  skip(): boolean {
    const blocking = this.items.filter((i) => i.blocking);
    for (const i of blocking) this.finish(i);
    return blocking.length > 0;
  }

  /** Something blocking plays (the scene ignores other taps until skipped). */
  blocking(): boolean {
    return this.items.some((i) => i.blocking);
  }

  cancelAll(): void {
    for (const i of [...this.items]) this.finish(i);
  }

  private finish(i: FxItem): void {
    const at = this.items.indexOf(i);
    if (at >= 0) this.items.splice(at, 1);
    i.progress = 1;
    i.onDone?.();
  }
}
