import { describe, expect, it } from 'vitest';
import { baselineAttributes } from '../src/data/attributes';
import { MEDKIT } from '../src/data/medkit';
import { getRole } from '../src/data/roles';
import { STAT_LIMITS } from '../src/data/statRules';
import { getWeapon } from '../src/data/weapons';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { moveTo } from '../src/sim/commands';
import { createRun } from '../src/sim/run/reducer';
import { type StatSource, baseStats, computeEffectiveStats } from '../src/sim/stats';
import { createWorld, snapshot } from '../src/sim/world';
import { FIRST_MISSION, runTicks, testController } from './helpers';

const plain = (role: StatSource['role'] = 'assault', over: Partial<StatSource> = {}): StatSource => ({
  role,
  attributes: baselineAttributes(),
  rank: 0,
  traits: [],
  equipment: { weapon: getRole(role).weaponId, armor: null, utility: [null, null] },
  ...over,
});
const stats = (s: StatSource) => computeEffectiveStats(s).stats;

describe('effective stats (TASK 11b)', () => {
  it('defaults equal the role and weapon base exactly', () => {
    for (const role of ['assault', 'marksman', 'medic'] as const) {
      const r = getRole(role);
      const w = getWeapon(r.weaponId);
      const s = stats(plain(role));
      expect(s).toEqual(baseStats(role));
      expect(s).toMatchObject({ maxHp: r.maxHp, moveSpeed: r.moveSpeed, sightRange: r.sightRange, accuracyMul: 1, longRangeAccuracyMul: 1, reloadTime: w.reloadTime, magazine: w.magazine, range: w.range, damageMul: 1, damageTakenMul: 1, stepNoiseMul: 1, wakeRadiusMul: 1, weaponNoiseRadius: w.noiseRadius, medkitSeconds: MEDKIT.channelSeconds });
      expect(computeEffectiveStats(plain(role)).sources).toEqual([]);
    }
  });

  const table: [string, Partial<StatSource>, (s: ReturnType<typeof stats>) => void][] = [
    ['Aim 7: +6% accuracy', { attributes: { ...baselineAttributes(), aim: 7 } }, (s) => expect(s.accuracyMul).toBeCloseTo(1.06)],
    ['Reflex 8: -12% reload', { attributes: { ...baselineAttributes(), reflex: 8 } }, (s) => expect(s.reloadTime).toBeCloseTo(getWeapon('rifle').reloadTime * 0.88)],
    ['Toughness 3: -8% HP', { attributes: { ...baselineAttributes(), toughness: 3 } }, (s) => expect(s.maxHp).toBe(92)],
    ['Perception 6: +3% sight', { attributes: { ...baselineAttributes(), perception: 6 } }, (s) => expect(s.sightRange).toBeCloseTo(12 * 1.03)],
    ['Stealth 7: quieter steps, smaller wake radius', { attributes: { ...baselineAttributes(), stealth: 7 } }, (s) => (expect(s.stepNoiseMul).toBeCloseTo(0.9), expect(s.wakeRadiusMul).toBeCloseTo(0.92))],
    ['Rank 2: +6% HP, +4% accuracy', { rank: 2 }, (s) => (expect(s.maxHp).toBe(106), expect(s.accuracyMul).toBeCloseTo(1.04))],
    ['Sharp-eyed: +1 tile sight', { traits: ['sharpEyed'] }, (s) => expect(s.sightRange).toBe(13)],
    ['inactive stress trait: nothing', { traits: ['nervous'] }, (s) => expect(s).toEqual(baseStats('assault'))],
    ['Light vest: -12% damage taken, -3% speed', { equipment: { weapon: 'rifle', armor: 'vest-light', utility: [null, null] } }, (s) => (expect(s.damageTakenMul).toBeCloseTo(0.88), expect(s.moveSpeed).toBeCloseTo(3.2 * 0.97))],
    ['Suppressor: quieter shots, less damage', { equipment: { weapon: 'rifle', armor: null, utility: ['suppressor', null] } }, (s) => (expect(s.weaponNoiseRadius).toBeCloseTo(14 * 0.55), expect(s.damageMul).toBeCloseTo(0.92))],
    ['Scope: range and long-range accuracy', { equipment: { weapon: 'rifle', armor: null, utility: ['scope', null] } }, (s) => (expect(s.range).toBe(13.5), expect(s.longRangeAccuracyMul).toBeCloseTo(1.04))],
    ['Extended magazine', { equipment: { weapon: 'rifle', armor: null, utility: ['ext-mag', null] } }, (s) => expect(s.magazine).toBe(Math.round(30 * 1.25))],
  ];
  for (const [name, over, check] of table) it(name, () => check(stats(plain('assault', over))));

  it('clamps stacked modifiers', () => {
    const s = stats(plain('assault', { attributes: { aim: 10, reflex: 10, toughness: 10, perception: 10, stealth: 10 }, rank: 5, traits: ['steadyHands', 'quickHands'], equipment: { weapon: 'rifle', armor: 'vest-heavy', utility: ['boots-quiet', 'suppressor'] } }));
    expect(s.accuracyMul).toBeLessThanOrEqual(STAT_LIMITS.accuracyMul[1]);
    expect(s.reloadTime).toBeGreaterThanOrEqual(getWeapon('rifle').reloadTime * STAT_LIMITS.reloadMul[0] - 1e-9);
    expect(s.stepNoiseMul).toBeGreaterThanOrEqual(STAT_LIMITS.stepNoiseMul[0]);
    const low = stats(plain('assault', { attributes: { aim: 1, reflex: 1, toughness: 1, perception: 1, stealth: 1 } }));
    expect(low.maxHp).toBeGreaterThanOrEqual(Math.round(100 * STAT_LIMITS.maxHpMul[0]));
    expect(low.accuracyMul).toBeGreaterThanOrEqual(STAT_LIMITS.accuracyMul[0]);
  });

  it('a world from a run roster uses the effective stats', () => {
    const run = createRun('stats-world');
    const roster = run.roster.map((s, i) => (i === 0 ? { ...s, equipment: { ...s.equipment, utility: ['ext-mag', null] as ('ext-mag' | null)[] } } : s));
    const w = createWorld(3, FIRST_MISSION, STARTING_SQUAD, { roster: roster.map((s) => ({ ...s, ammo: { loaded: 99, spare: 1 } })) });
    for (const [i, u] of w.units.entries()) {
      const e = computeEffectiveStats(roster[i]).stats;
      expect(u.stats).toEqual(e);
      expect(u.moveSpeed).toBe(e.moveSpeed);
      expect(u.maxHp).toBe(e.maxHp);
      expect(u.ammo).toBe(e.magazine);
    }
  });

  it('stays deterministic with modified stats', () => {
    const play = () => {
      const run = createRun('det-stats');
      const w = createWorld(9, FIRST_MISSION, STARTING_SQUAD, { roster: run.roster });
      const c = testController(w);
      c.issue(moveTo(w.units.map((u) => u.id), { x: w.map.spawn.x + 8, y: w.map.spawn.y }));
      runTicks(c, 300);
      return snapshot(w);
    };
    expect(play()).toBe(play());
  });
});
