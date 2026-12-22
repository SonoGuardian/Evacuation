import { describe, expect, it } from 'vitest';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { validateCallsign, validateSquadName } from '../src/sim/run/naming';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { applyCallsigns } from '../src/sim/run/rename';
import type { RunState } from '../src/sim/run/types';
import { parseSquadPrefs } from '../src/ui/squadPrefs';

describe('callsigns (TASK 12d)', () => {
  it('validates: trims, collapses spaces, length, characters, unique ignoring case', () => {
    expect(validateCallsign('  Iron   Wolf ', [])).toEqual({ ok: true, value: 'Iron Wolf' });
    expect(validateCallsign("O'Neil-2", [])).toEqual({ ok: true, value: "O'Neil-2" });
    expect(validateCallsign('Ёж', [])).toEqual({ ok: true, value: 'Ёж' });
    expect(validateCallsign(' a ', [])).toEqual({ ok: false, error: 'tooShort' });
    expect(validateCallsign('A'.repeat(13), [])).toEqual({ ok: false, error: 'tooLong' });
    expect(validateCallsign('<b>x</b>', [])).toEqual({ ok: false, error: 'badChars' });
    expect(validateCallsign('rook', ['Rook'])).toEqual({ ok: false, error: 'taken' });
    expect(validateSquadName('Night Shift 7')).toEqual({ ok: true, value: 'Night Shift 7' });
    expect(validateSquadName('X'.repeat(17))).toEqual({ ok: false, error: 'tooLong' });
  });

  it('RenameSoldier: valid names only, not during a mission/result, the fallen count, log has no names', () => {
    const run = createRun('r1');
    const id = run.roster[0].id;
    const renamed = applyRunAction(run, { type: 'RenameSoldier', soldierId: id, callsign: ' Hammer ' });
    expect(renamed.roster[0].callsign).toBe('Hammer');
    expect(renamed.roster[0].defaultCallsign).toBe(run.roster[0].callsign);
    expect(renamed.log.at(-1)).toEqual({ type: 'rename' });
    expect(JSON.stringify(renamed.log)).not.toContain('Hammer');
    expect(applyRunAction(renamed, { type: 'RenameSoldier', soldierId: id, callsign: renamed.roster[1].callsign.toUpperCase() })).toBe(renamed);
    expect(applyRunAction(run, { type: 'RenameSoldier', soldierId: id, callsign: 'x' })).toBe(run);
    const inMission: RunState = { ...run, phase: 'mission' };
    expect(applyRunAction(inMission, { type: 'RenameSoldier', soldierId: id, callsign: 'Hammer' })).toBe(inMission);
    const withFallen: RunState = { ...run, roster: run.roster.slice(1), fallen: [{ soldier: run.roster[0], nodeId: 'n' }] };
    const fallenName = run.roster[0].callsign;
    expect(applyRunAction(withFallen, { type: 'RenameSoldier', soldierId: run.roster[1].id, callsign: fallenName })).toBe(withFallen);
    expect(applyRunAction(withFallen, { type: 'RenameSoldier', soldierId: run.roster[0].id, callsign: 'Ghost' })).toBe(withFallen);
    const back = applyRunAction(renamed, { type: 'RenameSoldier', soldierId: id, callsign: run.roster[0].callsign });
    expect(back.roster[0].callsign).toBe(run.roster[0].callsign);
  });

  it('a new run and single missions start from stored overrides; bad ones are ignored', () => {
    const first = STARTING_SQUAD[0];
    const run = applyRunAction(createRun('x'), { type: 'StartRun', seed: 'x', callsigns: { [first.id]: 'Hammer', [STARTING_SQUAD[1].id]: 'hammer', [STARTING_SQUAD[2].id]: '<x>' } });
    expect(run.roster.map((s) => s.callsign)).toEqual(['Hammer', STARTING_SQUAD[1].callsign, STARTING_SQUAD[2].callsign, STARTING_SQUAD[3].callsign]);
    expect(run.roster[0].defaultCallsign).toBe(first.callsign);
    expect(run.roster[1].defaultCallsign).toBeUndefined();
    expect(applyCallsigns(STARTING_SQUAD, { [first.id]: 'Hammer' })[0].callsign).toBe('Hammer');
    expect(STARTING_SQUAD[0].callsign).toBe(first.callsign);
  });

  it('squad prefs parse safely', () => {
    expect(parseSquadPrefs(null)).toEqual({ squad: {}, callsigns: {} });
    expect(parseSquadPrefs('{bad')).toEqual({ squad: {}, callsigns: {} });
    expect(parseSquadPrefs(JSON.stringify({ squad: { name: 'A', colorId: 7 }, callsigns: { hale: 'Hammer', x: 3 } }))).toEqual({ squad: { name: 'A' }, callsigns: { hale: 'Hammer' } });
  });
});
