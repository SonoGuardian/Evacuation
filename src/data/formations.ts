import type { RoleId } from './roles';

/**
 * Squad formations for group move orders. Slot offsets are in the formation's local frame,
 * in tiles: `forward` points from the squad toward the target, `right` is 90 degrees clockwise.
 * Slot 0 is the leader, placed on the clicked tile. `free` = no slots (spread around the target).
 * Units fill slots in `slotPriority` role order (ties: lowest unit id first).
 */
export type FormationId = 'free' | 'column' | 'line' | 'wedge';

export interface FormationSlot {
  forward: number;
  right: number;
}

export interface FormationDef {
  id: FormationId;
  slots: readonly FormationSlot[];
  slotPriority: readonly RoleId[];
}

const s = (forward: number, right: number): FormationSlot => ({ forward, right });

export const FORMATIONS: Record<FormationId, FormationDef> = {
  free: { id: 'free', slots: [], slotPriority: [] },
  /** Single file, 1 tile apart. Point man first, medic in the middle, marksman at the rear. */
  column: {
    id: 'column',
    slots: [s(0, 0), s(-1, 0), s(-2, 0), s(-3, 0), s(-4, 0), s(-5, 0), s(-6, 0), s(-7, 0)],
    slotPriority: ['assault', 'medic', 'marksman'],
  },
  /** Side by side, 1.2 tiles apart, filling outward from the center. */
  line: {
    id: 'line',
    slots: [s(0, 0), s(0, 1.2), s(0, -1.2), s(0, 2.4), s(0, -2.4), s(0, 3.6), s(0, -3.6), s(0, 4.8)],
    slotPriority: ['assault', 'marksman', 'medic'],
  },
  /** V shape: leader at the tip, others alternate back-left / back-right. */
  wedge: {
    id: 'wedge',
    slots: [s(0, 0), s(-1.2, -1.2), s(-1.2, 1.2), s(-2.4, -2.4), s(-2.4, 2.4), s(-3.6, -3.6), s(-3.6, 3.6), s(-4.8, -4.8)],
    slotPriority: ['assault', 'medic', 'marksman'],
  },
};

/** Order the formation button cycles through. */
export const FORMATION_CYCLE: readonly FormationId[] = ['free', 'column', 'line', 'wedge'];

export const FORMATION_CONFIG = {
  /** Scale each unit's speed so a formation move arrives together and keeps its shape. */
  syncArrival: true,
  /** Never slow a unit below this fraction of its speed for synchronized arrival. */
  minSpeedFactor: 0.6,
} as const;

export function getFormation(id: FormationId): FormationDef {
  return FORMATIONS[id];
}

export function nextFormation(id: FormationId): FormationId {
  return FORMATION_CYCLE[(FORMATION_CYCLE.indexOf(id) + 1) % FORMATION_CYCLE.length];
}
