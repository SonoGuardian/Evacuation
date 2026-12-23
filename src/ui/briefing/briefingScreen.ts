import { t } from '../../i18n/en';
import { roleColor } from '../../render/palette';
import { currentNode } from '../../sim/run/reducer';
import type { RunAction, RunState } from '../../sim/run/types';
import { bar } from '../components/bar';
import { uiButton } from '../components/button';
import { flowStepper } from '../components/flowStepper';
import { rankChevrons } from '../components/rank';
import { cssColor, el } from '../dom';
import { nodeFacts, type RunDispatch } from '../run/nodeSheet';
import { runLayout } from '../run/runLayout';
import { icon } from '../theme/icons';
import { openRunGear } from '../gear/runGear';
import { readinessList } from '../components/readinessList';
import { briefingInput, buildReadiness } from '../viewmodels/readinessVM';
import { type BriefingDraft, addMove, deployAction, draftFor, isDeployMove, newDraft, previewRun, redo, setSquadFireMode, undo } from './briefingDraft';
import { buildBriefingView } from './briefingView';
import { fireModeRow, formationRow, gaitRow, openIdentity } from './briefingControls';
import { loadDraft, saveDraft } from './draftStore';

export interface BriefingHooks {
  /** Open the gear screen for a soldier; defaults to the TASK 15e Gear screen in transfer mode. */
  openGear?: (preview: RunState, soldierId: number, send: (a: RunAction) => void) => void;
  /** Readiness lines; defaults to the TASK 15f checklist for the draft preview. */
  readiness?: (preview: RunState, draft: BriefingDraft) => HTMLElement;
}

/**
 * Briefing (TASK 15b): Mission, Squad and Readiness for the chosen node. Edits go into a draft (kept
 * per run and node across reloads); `Deploy` commits it and starts the mission in one reducer call.
 * `Back to map` keeps the draft for this node.
 */
export function briefingScreen(run: RunState, dispatch: RunDispatch, hooks: BriefingHooks = {}): HTMLElement {
  const node = currentNode(run);
  const B = t.flow.briefing;
  const layout = runLayout(run, null, undefined, undefined, true);
  let draft = draftFor(run, loadDraft());
  const set = (d: BriefingDraft) => {
    draft = d;
    saveDraft(draft);
    render();
  };
  const send = (a: RunAction) => {
    if (isDeployMove(a)) set(addMove(run, draft, a));
    else dispatch(a);
  };

  const render = () => {
    const vm = buildBriefingView(run, draft);
    const preview = previewRun(run, draft);
    const main = layout.main;
    main.replaceChildren();
    if (run.provisioned) main.append(flowStepper('briefing', () => dispatch({ type: 'Back' })));
    main.append(el('h2', 'run-title', B.title));
    const grid = el('div', 'brief-grid');

    const mission = section(B.mission);
    if (node) mission.body.append(nodeFacts(node));
    mission.body.append(el('p', 'run-note', B.intelNote), el('p', 'muted brief-runid', vm.runId));

    const squad = section(B.squad);
    const cards = el('div', 'brief-soldiers');
    for (const s of vm.soldiers) {
      const c = el('button', `brief-soldier${s.wounded ? ' is-wounded' : ''}`);
      c.type = 'button';
      c.style.setProperty('--role', cssColor(roleColor(s.role as Parameters<typeof roleColor>[0])));
      c.setAttribute('aria-label', B.soldier(s.callsign, s.roleName));
      const head = el('div', 'brief-soldier__head');
      head.append(el('span', 'squad-badge', s.roleLetter), el('strong', '', s.callsign), rankChevrons(s.rank), el('span', 'muted', `${s.roleName} · ${t.fireMode.glyph[s.fireMode]}`));
      c.append(head, bar('hp', s.hp, s.maxHp), el('span', 'muted brief-soldier__line', s.attrs), el('span', 'brief-soldier__line num', [s.mags, ...s.gear].join(' · ')));
      c.addEventListener('click', () => (hooks.openGear ?? defaultGear)(preview, s.id, send));
      cards.append(c);
    }
    squad.body.append(
      cards,
      formationRow(vm.formation, (formation) => set({ ...draft, formation })),
      fireModeRow(vm.fireMode, (m) => set(setSquadFireMode(run, draft, m))),
      gaitRow(vm.gait, (gait) => set({ ...draft, gait })),
    );
    const tools = el('div', 'ui-actions brief-tools');
    tools.append(
      uiButton({ label: B.identity, icon: 'pencil', onPress: () => openIdentity(preview, send, dispatch) }).el,
      uiButton({ label: B.redistribute, icon: 'ammo', onPress: () => (hooks.openGear ?? defaultGear)(preview, vm.soldiers[0]?.id ?? 0, send) }).el,
      uiButton({ label: B.undo, icon: 'back', disabled: !vm.canUndo, onPress: () => set(undo(draft)) }).el,
      uiButton({ label: B.redo, disabled: !vm.canRedo, onPress: () => set(redo(draft)) }).el,
      uiButton({ label: B.discard, disabled: vm.pending === 0, onPress: () => set(newDraft(run)) }).el,
    );
    squad.body.append(tools, el('p', 'muted', B.changes(vm.pending)));

    const ready = section(B.readiness);
    if (vm.load) {
      const chip = el('p', `brief-load load-chip--${vm.load.level}`);
      chip.append(icon('weight'), document.createTextNode(` ${vm.load.text}`));
      ready.body.append(chip);
    }
    if (hooks.readiness) ready.body.append(hooks.readiness(preview, draft));
    else ready.body.append(readinessList(buildReadiness(briefingInput(preview)), (target) => target === 'gear' && (hooks.openGear ?? defaultGear)(preview, vm.soldiers[0]?.id ?? 0, send)));
    ready.body.append(el('p', 'run-note', B.deployHint));
    grid.append(mission.root, squad.root, ready.root);
    main.append(grid);

    layout.footer.replaceChildren(
      uiButton({ label: B.backToMap, icon: 'back', onPress: () => dispatch({ type: 'Back' }) }).el,
      uiButton({
        label: B.deploy,
        variant: 'primary',
        disabled: vm.deployDisabled,
        onPress: () => {
          const action = deployAction(draft);
          saveDraft(null);
          dispatch(action);
        },
      }).el,
    );
  };
  render();
  return layout.root;
}

function section(title: string): { root: HTMLElement; body: HTMLElement } {
  const root = el('details', 'brief-section');
  root.open = true;
  const summary = el('summary', 'brief-section__title', title);
  const body = el('div', 'brief-section__body');
  root.append(summary, body);
  return { root, body };
}

function defaultGear(preview: RunState, soldierId: number, send: (a: RunAction) => void): void {
  openRunGear(preview, soldierId, send);
}
