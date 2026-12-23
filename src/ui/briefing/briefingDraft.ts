import { DEFAULT_FIRE_MODE, type FireMode } from '../../data/fireModes';
import type { FormationId } from '../../data/formations';
import type { Gait } from '../../data/noise';
import type { DeployMove } from '../../sim/run/deploy';
import { applyRunAction } from '../../sim/run/reducer';
import type { RunAction, RunState } from '../../sim/run/types';

/**
 * The Briefing draft (TASK 15b): squad-level defaults and the moves made on the briefing, not yet
 * committed. `Deploy` sends them in one reducer call. Pure; the store keeps it per run and node.
 */
export interface BriefingDraft {
  seed: string;
  nodeId: string;
  formation: FormationId;
  gait: Gait;
  moves: DeployMove[];
  /** Undone moves, for Redo (cleared by a new move). */
  redo: DeployMove[];
  /** Moves before this index fell out of the undo history (only the last 20 can be undone). */
  locked: number;
}

export const DRAFT_HISTORY_MAX = 20;
const MOVE_TYPES: readonly string[] = ['SetFireMode', 'ShiftMags', 'Equip', 'Unequip', 'RenameSoldier'];

export function isDeployMove(a: RunAction): a is DeployMove {
  return MOVE_TYPES.includes(a.type);
}

export function newDraft(run: RunState): BriefingDraft {
  return {
    seed: run.seed,
    nodeId: run.position.nodeId ?? '',
    formation: run.missionSetup?.formation ?? 'free',
    gait: run.missionSetup?.gait ?? 'walk',
    moves: [],
    redo: [],
    locked: 0,
  };
}

/** The stored draft if it belongs to this run's chosen node, else a fresh one (a different node discards it). */
export function draftFor(run: RunState, stored: BriefingDraft | null): BriefingDraft {
  return stored && stored.seed === run.seed && stored.nodeId === run.position.nodeId ? stored : newDraft(run);
}

/** The run as it will be after Deploy's moves (before StartMission). */
export function previewRun(run: RunState, draft: BriefingDraft): RunState {
  return draft.moves.reduce((r, m) => applyRunAction(r, m), run);
}

/** Add a move if it changes anything (the reducer is the judge). History keeps the last 20 moves undoable. */
export function addMove(run: RunState, draft: BriefingDraft, move: DeployMove): BriefingDraft {
  const before = previewRun(run, draft);
  if (applyRunAction(before, move) === before) return draft;
  const moves = [...draft.moves, move];
  return { ...draft, moves, redo: [], locked: Math.max(draft.locked, moves.length - DRAFT_HISTORY_MAX) };
}

export function canUndo(draft: BriefingDraft): boolean {
  return draft.moves.length > draft.locked;
}

export function undo(draft: BriefingDraft): BriefingDraft {
  if (!canUndo(draft)) return draft;
  const last = draft.moves[draft.moves.length - 1];
  return { ...draft, moves: draft.moves.slice(0, -1), redo: [...draft.redo, last] };
}

export function redo(draft: BriefingDraft): BriefingDraft {
  const next = draft.redo[draft.redo.length - 1];
  return next ? { ...draft, moves: [...draft.moves, next], redo: draft.redo.slice(0, -1) } : draft;
}

/** Squad default fire mode: one SetFireMode per soldier whose mode differs. */
export function setSquadFireMode(run: RunState, draft: BriefingDraft, mode: FireMode): BriefingDraft {
  let d = draft;
  for (const s of previewRun(run, draft).roster) if ((s.fireMode ?? DEFAULT_FIRE_MODE) !== mode) d = addMove(run, d, { type: 'SetFireMode', soldierId: s.id, mode });
  return d;
}

/** The squad's common fire mode, or null when soldiers differ. */
export function squadFireMode(run: RunState): FireMode | null {
  const modes = new Set(run.roster.map((s) => s.fireMode ?? DEFAULT_FIRE_MODE));
  return modes.size === 1 ? [...modes][0] : null;
}

export function deployAction(draft: BriefingDraft): RunAction {
  return { type: 'Deploy', moves: draft.moves, setup: { formation: draft.formation, gait: draft.gait } };
}

/** Changes not deployed yet (moves plus non-default squad settings are always sent, so count moves only). */
export function pendingCount(draft: BriefingDraft): number {
  return draft.moves.length;
}
