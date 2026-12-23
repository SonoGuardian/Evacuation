import { describe, expect, it } from 'vitest';
import { RUN } from '../src/data/run';
import { applyRunAction, createRun, currentNode } from '../src/sim/run/reducer';
import type { MissionResult, RunAction, RunState } from '../src/sim/run/types';

const win = (run: RunState, shots = 10): MissionResult => ({
  outcome: 'success',
  durationSeconds: 120,
  stats: { shots, hits: 5, kills: 3, damageTaken: 20, roundsSpent: shots },
  survivors: run.roster.map((s) => ({ id: s.id, hp: s.hp - 10, ammo: { loaded: 5, spare: 1 }, kills: 1 })),
  itemRecovered: false,
  medkitsLeft: null,
});

const firstOf = (run: RunState, kind: string) => run.map[run.position.layer].find((n) => n.kind === kind)!.id;

/** Play a whole run choosing the first mission of every layer and winning every mission. */
function script(seed: string): RunAction[] {
  const actions: RunAction[] = [{ type: 'StartRun', seed }];
  let run = createRun(seed);
  for (let layer = 0; layer < run.map.length; layer++) {
    const node = run.map[layer].find((n) => n.kind === 'mission' || n.kind === 'final')!;
    for (const a of [{ type: 'ChooseNode', nodeId: node.id }, { type: 'StartMission' }] as RunAction[]) {
      actions.push(a);
      run = applyRunAction(run, a);
    }
    const done: RunAction = { type: 'CompleteMission', result: win(run) };
    actions.push(done);
    run = applyRunAction(run, done);
    if (run.phase === 'result') {
      actions.push({ type: 'Continue' });
      run = applyRunAction(run, { type: 'Continue' });
    }
  }
  return actions;
}

const play = (actions: RunAction[]) => actions.reduce(applyRunAction, createRun('unused'));

describe('run state', () => {
  it('starts with the four soldiers, 2 medkits and 2 reserve mags per weapon class', () => {
    const run = createRun('alpha');
    expect(run.roster.map((s) => s.callsign)).toEqual(['Anvil', 'Rook', 'Kestrel', 'Patch']);
    expect(run.pack.resources).toEqual({ medkit: 2, 'ammo.rifle': 2, 'ammo.dmr': 2, 'ammo.pdw': 2, scrap: 0, parts: 0, rations: 0, intel: 0 });
    expect(run.version).toBe(4);
    expect(run.phase).toBe('map');
  });

  it('is deterministic: same seed + same actions = identical state', () => {
    const a = play(script('alpha'));
    const b = play(script('alpha'));
    expect(a).toEqual(b);
    expect(a.phase).toBe('won');
    expect(play(script('beta')).map).not.toEqual(a.map);
  });

  it('survives a JSON round trip and keeps working', () => {
    const actions = script('gamma');
    const half = actions.slice(0, 6).reduce(applyRunAction, createRun('x'));
    const copy = JSON.parse(JSON.stringify(half)) as RunState;
    expect(copy).toEqual(half);
    const rest = actions.slice(6);
    expect(rest.reduce(applyRunAction, copy)).toEqual(rest.reduce(applyRunAction, half));
  });

  it('ignores invalid actions (wrong phase, unknown id)', () => {
    const run = createRun('alpha');
    for (const a of [
      { type: 'StartMission' },
      { type: 'Continue' },
      { type: 'CampRest' },
      { type: 'CampHeal', soldierId: 1 },
      { type: 'CachePick', option: 'ammo' },
      { type: 'ChooseNode', nodeId: 'L5N0' },
      { type: 'ChooseNode', nodeId: 'nope' },
      { type: 'CompleteMission', result: win(run) },
    ] as RunAction[]) {
      expect(applyRunAction(run, a)).toBe(run);
    }
  });

  it('phases go map -> briefing -> mission -> result -> map (next layer)', () => {
    let run = createRun('alpha');
    run = applyRunAction(run, { type: 'ChooseNode', nodeId: 'L0N0' });
    expect(run.phase).toBe('briefing');
    run = applyRunAction(run, { type: 'Back' });
    expect([run.phase, run.position.nodeId]).toEqual(['map', null]);
    run = applyRunAction(applyRunAction(run, { type: 'ChooseNode', nodeId: 'L0N0' }), { type: 'StartMission' });
    expect(run.phase).toBe('mission');
    run = applyRunAction(run, { type: 'CompleteMission', result: win(run) });
    expect(run.phase).toBe('result');
    run = applyRunAction(run, { type: 'Continue' });
    expect(run.position).toEqual({ layer: 1, nodeId: null });
  });

  it('a failed mission (squad dead) loses the run', () => {
    let run = applyRunAction(applyRunAction(createRun('a'), { type: 'ChooseNode', nodeId: 'L0N0' }), { type: 'StartMission' });
    run = applyRunAction(run, { type: 'CompleteMission', result: { ...win(run), outcome: 'failed', survivors: [] } });
    expect(run.phase).toBe('lost');
    expect(run.fallen).toHaveLength(4);
    expect(run.log.at(-1)).toMatchObject({ type: 'end', outcome: 'lost' });
  });

  it('abandon ends the run', () => {
    const run = applyRunAction(createRun('a'), { type: 'Abandon' });
    expect(run.phase).toBe('lost');
    expect(run.log.at(-1)).toMatchObject({ type: 'end', outcome: 'abandoned' });
  });

  it('camp: rest once, medkits heal up to max and run out', () => {
    let run = createRun('camp');
    run = { ...run, position: { layer: 2, nodeId: null }, roster: run.roster.map((s) => ({ ...s, hp: 10 })) };
    run = applyRunAction(run, { type: 'ChooseNode', nodeId: firstOf(run, 'camp') });
    expect(run.phase).toBe('camp');
    run = applyRunAction(run, { type: 'CampRest' });
    const max = run.roster[0].maxHp;
    expect(run.roster[0].hp).toBe(10 + Math.round(max * RUN.campRestHealPct));
    expect(applyRunAction(run, { type: 'CampRest' })).toBe(run);
    run = applyRunAction(run, { type: 'CampHeal', soldierId: 1 });
    run = applyRunAction(run, { type: 'CampHeal', soldierId: 1 });
    expect(run.roster[0].hp).toBe(max);
    expect(run.pack.resources.medkit).toBe(0);
    const healed = applyRunAction(run, { type: 'CampHeal', soldierId: 2 });
    expect(healed).toBe(run);
    run = applyRunAction(run, { type: 'Continue' });
    expect(run.log.at(-1)).toEqual({ type: 'camp', rest: true, medkitsUsed: 2 });
    expect(run.phase).toBe('map');
  });

  it('cannot heal a soldier at full HP', () => {
    let run = createRun('camp');
    run = applyRunAction({ ...run, position: { layer: 2, nodeId: null } }, { type: 'ChooseNode', nodeId: 'L2N2' });
    expect(currentNode(run)?.kind).toBe('camp');
    expect(applyRunAction(run, { type: 'CampHeal', soldierId: 1 })).toBe(run);
  });
});
