import { describe, expect, it } from 'vitest';
import { BRIEFING } from '../src/data/briefing';
import { createBase } from '../src/sim/base/base';
import { autoFill, squadOptions, startExpedition } from '../src/sim/base/provision';
import { runMission } from '../src/sim/run/missionSetup';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import type { RunState } from '../src/sim/run/types';
import { type BriefingDraft, addMove, canUndo, deployAction, draftFor, newDraft, previewRun, redo, setSquadFireMode, squadFireMode, undo, DRAFT_HISTORY_MAX } from '../src/ui/briefing/briefingDraft';
import { buildBriefingView } from '../src/ui/briefing/briefingView';
import { ICON_NAMES } from '../src/ui/theme/icons';
import { nodeInfo } from '../src/ui/viewmodels/nodeVM';
import { squadStripVM } from '../src/ui/viewmodels/squadStripVM';

function briefingRun(): RunState {
  const run = createRun('brief-test');
  const node = run.map[0].find((n) => n.mission)!;
  return applyRunAction(run, { type: 'ChooseNode', nodeId: node.id });
}

function shelterRun(): RunState {
  const base = createBase('brief-base');
  const run = startExpedition(base, autoFill(base, squadOptions(base, 'r1')), 'r1')!.run;
  const node = run.map[0].find((n) => n.mission)!;
  return applyRunAction(run, { type: 'ChooseNode', nodeId: node.id });
}

const finite = (o: unknown): boolean => JSON.stringify(o).match(/NaN|Infinity|null,"max"|undefined/) === null;

describe('node cards (15b)', () => {
  it('every node of several runs gives finite info and real icons', () => {
    for (const seed of ['a', 'b', 'c']) {
      for (const layer of createRun(seed).map)
        for (const node of layer) {
          const n = nodeInfo(node, node.kind === 'mission');
          expect(ICON_NAMES).toContain(n.icon);
          if (n.objectiveIcon) expect(ICON_NAMES).toContain(n.objectiveIcon);
          if (node.mission) expect(n.lengthText).toBeTruthy();
          if (n.threat) expect(n.threat.pips).toBeLessThanOrEqual(BRIEFING.threatMax);
          expect(JSON.stringify(n)).not.toMatch(/NaN|undefined/);
        }
    }
  });
});

describe('briefing draft (15b)', () => {
  it('ignores moves the reducer refuses, undoes and redoes', () => {
    const run = briefingRun();
    let d = newDraft(run);
    d = addMove(run, d, { type: 'ShiftMags', soldierId: 999, delta: 1 });
    expect(d.moves).toHaveLength(0);
    d = addMove(run, d, { type: 'SetFireMode', soldierId: run.roster[0].id, mode: 'hold' });
    expect(d.moves).toHaveLength(1);
    expect(previewRun(run, d).roster[0].fireMode).toBe('hold');
    d = undo(d);
    expect(d.moves).toHaveLength(0);
    expect(previewRun(run, d).roster[0].fireMode).not.toBe('hold');
    d = redo(d);
    expect(previewRun(run, d).roster[0].fireMode).toBe('hold');
  });

  it('keeps at most 20 moves undoable', () => {
    const run = briefingRun();
    let d = newDraft(run);
    for (let i = 0; i < 26; i++) d = addMove(run, d, { type: 'SetFireMode', soldierId: run.roster[0].id, mode: i % 2 ? 'hold' : 'free' });
    let undos = 0;
    while (canUndo(d)) {
      d = undo(d);
      undos++;
    }
    expect(undos).toBe(DRAFT_HISTORY_MAX);
  });

  it('squad fire mode sets every soldier; mixed reads as null', () => {
    const run = briefingRun();
    const d = setSquadFireMode(run, newDraft(run), 'hold');
    expect(squadFireMode(previewRun(run, d))).toBe('hold');
    const mixed = addMove(run, d, { type: 'SetFireMode', soldierId: run.roster[0].id, mode: 'free' });
    expect(squadFireMode(previewRun(run, mixed))).toBeNull();
  });

  it('is kept for the same node and discarded for another', () => {
    const run = briefingRun();
    const d = { ...newDraft(run), formation: 'wedge' as const };
    expect(draftFor(run, d).formation).toBe('wedge');
    const other = { ...run, position: { ...run.position, nodeId: 'another-node' } };
    expect(draftFor(other, d).formation).toBe('free');
  });

  it('Deploy applies the draft and starts the mission in one reducer call', () => {
    const run = briefingRun();
    let d: BriefingDraft = { ...newDraft(run), formation: 'column', gait: 'sneak' };
    d = setSquadFireMode(run, d, 'free');
    const after = applyRunAction(run, deployAction(d));
    expect(after.phase).toBe('mission');
    expect(after.roster.every((s) => s.fireMode === 'free')).toBe(true);
    expect(runMission(after)?.setup).toEqual({ formation: 'column', gait: 'sneak' });
    // Not from the map phase.
    expect(applyRunAction(applyRunAction(run, { type: 'Back' }), deployAction(d)).phase).toBe('map');
  });
});

describe('briefing view and squad strip (15b)', () => {
  it('lists the squad, the load and disables Deploy only when overloaded', () => {
    const run = shelterRun();
    const vm = buildBriefingView(run, newDraft(run));
    expect(vm.soldiers).toHaveLength(run.roster.length);
    expect(vm.load).not.toBeNull();
    expect(vm.deployDisabled).toBe(false);
    const heavy = { ...run, pack: { ...run.pack, resources: { ...run.pack.resources, scrap: 400 } } };
    const hv = buildBriefingView(heavy, newDraft(heavy));
    expect(hv.overloaded).toBe(true);
    expect(hv.deployDisabled).toBe(true);
    expect(finite(vm)).toBe(true);
  });

  it('strip shows HP pips and marks the wounded', () => {
    const run = briefingRun();
    const hurt = { ...run, roster: run.roster.map((s, i) => (i === 0 ? { ...s, hp: Math.floor(s.maxHp * 0.3) } : s)) };
    const vm = squadStripVM(hurt);
    expect(vm.soldiers[0].wounded).toBe(true);
    expect(vm.soldiers[1].wounded).toBe(false);
    expect(vm.soldiers[1].hpPips).toBe(5);
    expect(vm.load).toBeNull();
  });
});
