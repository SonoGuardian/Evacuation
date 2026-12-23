/**
 * Expedition stepper (TASK 15a): Squad -> Loadout -> Map -> Briefing. Pure: which step is current,
 * which are done and which can be tapped. Back never destroys committed state: once the
 * expedition started (the base paid), Squad and Loadout are done and no longer tappable.
 */
export type FlowStep = 'squad' | 'loadout' | 'map' | 'briefing';
export const FLOW_STEPS: readonly FlowStep[] = ['squad', 'loadout', 'map', 'briefing'];

export interface FlowStepVM {
  id: FlowStep;
  state: 'done' | 'current' | 'todo';
  /** Tapping goes there. */
  canGo: boolean;
}

export function flowSteps(current: FlowStep): FlowStepVM[] {
  const at = FLOW_STEPS.indexOf(current);
  const started = at >= FLOW_STEPS.indexOf('map');
  return FLOW_STEPS.map((id, i) => {
    const state = i < at ? 'done' : i === at ? 'current' : 'todo';
    // Prepare: Squad <-> Loadout. Run: Briefing -> Map only (a node must be chosen to reach Briefing).
    const canGo = state !== 'current' && (started ? id === 'map' && current === 'briefing' : id === 'squad' || id === 'loadout');
    return { id, state, canGo };
  });
}
