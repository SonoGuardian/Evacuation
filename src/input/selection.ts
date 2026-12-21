import type { TilePos } from '../sim/types';
import type { BoxRect } from '../render/markerView';

type Listener = () => void;

/** Which units the player has selected. UI state only; the sim never sees it. */
export class Selection {
  private ids = new Set<number>();
  private listeners: Listener[] = [];
  /** Box-select rectangle in world pixels while dragging, else null. */
  box: BoxRect | null = null;
  /** Tile under the mouse (desktop only), for formation previews. Null on touch. */
  hover: TilePos | null = null;

  get selected(): ReadonlySet<number> {
    return this.ids;
  }

  get list(): number[] {
    return [...this.ids].sort((a, b) => a - b);
  }

  has(id: number): boolean {
    return this.ids.has(id);
  }

  set(ids: Iterable<number>): void {
    this.ids = new Set(ids);
    this.emit();
  }

  add(ids: Iterable<number>): void {
    for (const id of ids) this.ids.add(id);
    this.emit();
  }

  toggle(id: number): void {
    if (this.ids.has(id)) this.ids.delete(id);
    else this.ids.add(id);
    this.emit();
  }

  clear(): void {
    if (this.ids.size === 0) return;
    this.ids.clear();
    this.emit();
  }

  /** Drop ids that fail `keep` (e.g. soldiers who died). */
  retain(keep: (id: number) => boolean): void {
    const next = [...this.ids].filter(keep);
    if (next.length !== this.ids.size) this.set(next);
  }

  onChange(fn: Listener): void {
    this.listeners.push(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
