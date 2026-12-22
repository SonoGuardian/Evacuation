import { describe, expect, it } from 'vitest';
import { DEFAULT_SQUAD_NAME } from '../src/data/naming';
import { DEFAULT_SQUAD_COLOR, SQUAD_COLORS, SQUAD_CONTRAST_MIN } from '../src/data/squadColors';
import { FOG } from '../src/data/visuals';
import { GROUND_COLORS } from '../src/render/art/draw/ground';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { squadIdentity } from '../src/sim/run/squadIdentity';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { squadSetupVM, withCallsign, withSquadColor, withSquadName } from '../src/ui/viewmodels/squadSetupVM';
import { emptySquadPrefs } from '../src/ui/squadPrefs';

function lum(c: number): number {
  const ch = [16, 8, 0].map((s) => ((c >> s) & 255) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a: number, b: number) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('squad colour and name (TASK 12e)', () => {
  it('every squad colour has 3:1 contrast against the grounds and the fog', () => {
    const backs = { road: GROUND_COLORS.road, alley: GROUND_COLORS.alley, sidewalk: GROUND_COLORS.sidewalk, lot: GROUND_COLORS.lot, grass: GROUND_COLORS.grass, parking: GROUND_COLORS.parking, fog: FOG.color, outside: FOG.outside };
    expect(SQUAD_COLORS).toHaveLength(8);
    for (const c of SQUAD_COLORS) for (const [k, b] of Object.entries(backs)) expect(contrast(c.color, b), `${c.id} on ${k}`).toBeGreaterThanOrEqual(SQUAD_CONTRAST_MIN);
  });

  it('older saves get defaults; a new run takes the stored identity; SetSquadIdentity validates', () => {
    const old = createRun('s');
    delete old.squad;
    expect(squadIdentity(old)).toEqual({ name: DEFAULT_SQUAD_NAME, colorId: DEFAULT_SQUAD_COLOR });
    const run = createRun('s', {}, { name: ' Night  Shift ', colorId: 'teal' });
    expect(run.squad).toEqual({ name: 'Night Shift', colorId: 'teal' });
    expect(createRun('s', {}, { name: '!', colorId: 'nope' }).squad).toEqual({ name: DEFAULT_SQUAD_NAME, colorId: DEFAULT_SQUAD_COLOR });
    const a = applyRunAction(run, { type: 'SetSquadIdentity', colorId: 'sand' });
    expect(a.squad).toEqual({ name: 'Night Shift', colorId: 'sand' });
    const b = applyRunAction(a, { type: 'SetSquadIdentity', name: 'x', colorId: 'pink' });
    expect(b).toBe(a);
    expect(applyRunAction(a, { type: 'SetSquadIdentity', name: 'Second Platoon' }).squad?.name).toBe('Second Platoon');
    expect(applyRunAction(old, { type: 'SetSquadIdentity', colorId: 'violet' }).squad).toEqual({ name: DEFAULT_SQUAD_NAME, colorId: 'violet' });
  });

  it('setup view model: swatches, typed-name errors, callsigns and resets', () => {
    let prefs = emptySquadPrefs();
    const vm = squadSetupVM(prefs);
    expect(vm.name).toBe(DEFAULT_SQUAD_NAME);
    expect(vm.swatches.filter((s) => s.selected).map((s) => s.id)).toEqual([DEFAULT_SQUAD_COLOR]);
    expect(squadSetupVM(prefs, 'a').nameError).toMatch(/At least 2/);
    prefs = withSquadColor(withSquadName(prefs, 'Echo'), 'white');
    expect(withSquadColor(prefs, 'nope')).toBe(prefs);
    expect(withSquadName(prefs, '<>')).toBe(prefs);
    prefs = withCallsign(prefs, STARTING_SQUAD[0].id, 'Hammer');
    const v2 = squadSetupVM(prefs);
    expect(v2.name).toBe('Echo');
    expect(v2.colorId).toBe('white');
    expect(v2.soldiers[0]).toMatchObject({ callsign: 'Hammer', original: STARTING_SQUAD[0].callsign });
    expect(v2.soldiers[1].others).toContain('Hammer');
    expect(withCallsign(prefs, STARTING_SQUAD[0].id, STARTING_SQUAD[0].callsign).callsigns).toEqual({});
  });
});
