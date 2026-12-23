import type { ModuleId } from '../../data/modules';
import { RESOURCE_IDS, type Resources } from '../../data/resources';
import { SHELTER_LAYOUT, cellOfSlot, type ShelterLayout } from '../../data/shelterLayout';
import type { BaseAction } from '../../sim/base/actions';
import { runLoadFraction } from '../../sim/base/provision';
import { loadLevel } from '../../sim/encumbrance';
import type { BaseState, Settlement } from '../../sim/base/types';
import type { RunState } from '../../sim/run/types';

/**
 * What the shelter view animates (TASK 14e/14f), as plain data from state changes. Pure: the scene
 * only plays these. A result applied twice (no change) gives no event.
 */
export type ShelterFxEvent =
  | { kind: 'build' | 'upgrade' | 'demolish'; cellId: string; moduleId: ModuleId; level: number; spent: Partial<Resources> }
  | { kind: 'expand'; cellId: string }
  | { kind: 'craft'; cellId: string; spent: Partial<Resources> };

function cellOf(base: BaseState, id: ModuleId, layout: ShelterLayout): string | null {
  const core = layout.cells.find((c) => c.coreModule === id);
  if (core) return core.id;
  const m = base.modules.find((x) => x.id === id);
  if (!m || m.slot === 'core') return null;
  return cellOfSlot(layout, m.slot - 1)?.id ?? null;
}

function spent(before: BaseState, after: BaseState): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const id of RESOURCE_IDS) if (after.stock[id] < before.stock[id]) out[id] = before.stock[id] - after.stock[id];
  return out;
}

export function actionFx(before: BaseState, after: BaseState, action: BaseAction, layout: ShelterLayout = SHELTER_LAYOUT): ShelterFxEvent[] {
  if (before === after) return [];
  switch (action.type) {
    case 'Build': {
      const cellId = cellOf(after, action.moduleId, layout);
      return cellId && !before.modules.some((m) => m.id === action.moduleId) ? [{ kind: 'build', cellId, moduleId: action.moduleId, level: 1, spent: spent(before, after) }] : [];
    }
    case 'Upgrade': {
      const cellId = cellOf(after, action.moduleId, layout);
      const was = before.modules.find((m) => m.id === action.moduleId)?.level ?? 0;
      const now = after.modules.find((m) => m.id === action.moduleId)?.level ?? 0;
      return cellId && now > was ? [{ kind: 'upgrade', cellId, moduleId: action.moduleId, level: now, spent: spent(before, after) }] : [];
    }
    case 'Demolish': {
      const cellId = cellOf(before, action.moduleId, layout);
      const gone = !after.modules.some((m) => m.id === action.moduleId);
      return cellId && gone ? [{ kind: 'demolish', cellId, moduleId: action.moduleId, level: 0, spent: {} }] : [];
    }
    case 'ExpandSlots': {
      const cell = after.slots > before.slots ? cellOfSlot(layout, after.slots - 1) : undefined;
      return cell ? [{ kind: 'expand', cellId: cell.id }] : [];
    }
    case 'Craft': {
      const cellId = cellOf(after, 'workshop', layout) ?? cellOf(after, 'infirmary', layout);
      return cellId ? [{ kind: 'craft', cellId, spent: spent(before, after) }] : [];
    }
  }
}

export interface DepartureParams {
  figures: number;
  /** Bigger backpacks: the squad left Heavy or worse. */
  heavy: boolean;
}

export function departureParams(run: RunState): DepartureParams {
  return { figures: run.roster.length, heavy: ['heavy', 'overloaded'].includes(loadLevel(runLoadFraction(run))) };
}

export interface ReturnParams {
  outcome: Settlement['outcome'];
  /** Figures coming down the shaft (0 on a loss). */
  group: number;
  /** Crate sprites carried in: banked + returned loot stage 0..3. */
  crates: number;
  /** Storage full: crates left outside on the surface. */
  outside: boolean;
  /** A won run makes the next rubble cell glow once (EP gained). */
  glowNextCell: boolean;
}

/** Loot stage by weight-free count of banked and returned materials: 1..3 (0 = nothing). */
export function crateStage(units: number): number {
  return units <= 0 ? 0 : units < 10 ? 1 : units < 25 ? 2 : 3;
}

export function returnParams(summary: Settlement, survivors: number): ReturnParams {
  const count = (r: Partial<Resources>) => Object.values(r).reduce((a: number, n) => a + (n ?? 0), 0);
  const units = count(summary.banked) + count(summary.returned);
  const group = summary.outcome === 'lost' ? 0 : summary.outcome === 'retreated' ? Math.max(1, Math.min(survivors, 2)) : Math.max(1, survivors);
  return {
    outcome: summary.outcome,
    group,
    crates: summary.outcome === 'lost' ? 0 : crateStage(units),
    outside: count(summary.overflow) > 0,
    glowNextCell: summary.outcome === 'won' && summary.epEarned > 0,
  };
}
