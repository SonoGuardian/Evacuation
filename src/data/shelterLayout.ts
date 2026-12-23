/**
 * Shelter cross-section layout (TASK 14a): a grid of rooms under the surface, an elevator shaft on
 * the left. One room per cell. Slot cells map to BaseState slot numbers (`slotIndex + 1`) and unlock
 * in index order, so locked cells sit at the bottom ("dig deeper").
 */
export type CoreModuleId = 'commandPost' | 'storage';

export interface LayoutCell {
  id: string;
  col: number;
  row: number;
  kind: 'core' | 'slot';
  coreModule?: CoreModuleId;
  /** 0..6 when kind === 'slot'. */
  slotIndex?: number;
}

export interface ShelterLayout {
  grid: { cols: number; rows: number };
  cells: LayoutCell[];
  /** Corridors and elevator links (undirected). */
  links: { from: string; to: string }[];
  surface: { hatchCol: number };
  shaft: { side: 'left' };
}

export const SHELTER_LAYOUT: ShelterLayout = {
  grid: { cols: 3, rows: 3 },
  cells: [
    { id: 'c0', col: 0, row: 0, kind: 'core', coreModule: 'commandPost' },
    { id: 'c1', col: 1, row: 0, kind: 'core', coreModule: 'storage' },
    { id: 'c2', col: 2, row: 0, kind: 'slot', slotIndex: 0 },
    { id: 'c3', col: 0, row: 1, kind: 'slot', slotIndex: 1 },
    { id: 'c4', col: 1, row: 1, kind: 'slot', slotIndex: 2 },
    { id: 'c5', col: 2, row: 1, kind: 'slot', slotIndex: 3 },
    { id: 'c6', col: 0, row: 2, kind: 'slot', slotIndex: 4 },
    { id: 'c7', col: 1, row: 2, kind: 'slot', slotIndex: 5 },
    { id: 'c8', col: 2, row: 2, kind: 'slot', slotIndex: 6 },
  ],
  links: [
    { from: 'c0', to: 'c1' },
    { from: 'c1', to: 'c2' },
    { from: 'c3', to: 'c4' },
    { from: 'c4', to: 'c5' },
    { from: 'c6', to: 'c7' },
    { from: 'c7', to: 'c8' },
    // Elevator shaft (left column).
    { from: 'c0', to: 'c3' },
    { from: 'c3', to: 'c6' },
  ],
  surface: { hatchCol: 0 },
  shaft: { side: 'left' },
};

/** Fill stage thresholds (share of cap): stage = first index whose limit the share does not exceed, else 4. */
export const FILL_STAGES: readonly number[] = [0, 0.25, 0.5, 0.75];
/** Storage "near cap" badge: any resource at or above this share of its cap (matches the hub strip). */
export const NEAR_CAP_SHARE = 0.8;
/** Most badges drawn on one cell. */
export const MAX_BADGES = 2;
/** Largest squad the Barracks can hold (for the bunk dressing). */
export const MAX_BUNKS = 5;

/** Problems with a layout (empty = valid). Pure, used by tests and the dev board. */
export function validateLayout(l: ShelterLayout, slotCount = 7): string[] {
  const errors: string[] = [];
  const byId = new Map(l.cells.map((c) => [c.id, c]));
  if (byId.size !== l.cells.length) errors.push('duplicate cell id');
  const spots = new Set(l.cells.map((c) => `${c.col},${c.row}`));
  if (spots.size !== l.cells.length) errors.push('overlapping cells');
  if (l.cells.some((c) => c.col < 0 || c.row < 0 || c.col >= l.grid.cols || c.row >= l.grid.rows)) errors.push('cell outside grid');
  for (const core of ['commandPost', 'storage'] as const) if (l.cells.filter((c) => c.coreModule === core).length !== 1) errors.push(`core ${core}`);
  for (let i = 0; i < slotCount; i++) if (l.cells.filter((c) => c.kind === 'slot' && c.slotIndex === i).length !== 1) errors.push(`slot ${i}`);
  if (l.links.some((k) => !byId.has(k.from) || !byId.has(k.to))) errors.push('link to unknown cell');
  if (reachable(l, l.cells.map((c) => c.id)).size !== l.cells.length) errors.push('unreachable cell');
  // Unlocking in index order must grow one connected region from the core rooms.
  const open = l.cells.filter((c) => c.kind === 'core').map((c) => c.id);
  for (let i = 0; i < slotCount; i++) {
    const cell = l.cells.find((c) => c.slotIndex === i);
    if (!cell) continue;
    open.push(cell.id);
    if (reachable(l, open).size !== open.length) errors.push(`unlock order breaks at slot ${i}`);
  }
  return errors;
}

/** Cells reachable from the first allowed cell, moving only through allowed cells. */
export function reachable(l: ShelterLayout, allowed: readonly string[]): Set<string> {
  const ok = new Set(allowed);
  const seen = new Set<string>();
  const stack = allowed.length ? [allowed[0]] : [];
  while (stack.length) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const k of l.links) {
      const next = k.from === id ? k.to : k.to === id ? k.from : null;
      if (next && ok.has(next) && !seen.has(next)) stack.push(next);
    }
  }
  return seen;
}

export function cellOfSlot(l: ShelterLayout, slotIndex: number): LayoutCell | undefined {
  return l.cells.find((c) => c.kind === 'slot' && c.slotIndex === slotIndex);
}
