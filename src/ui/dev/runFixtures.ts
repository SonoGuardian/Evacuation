import { applyRunAction, createRun } from '../../sim/run/reducer';
import { refreshMaxHp } from '../../sim/run/roster';
import type { RunNodeKind } from '../../data/run';
import type { MissionResult, RunState } from '../../sim/run/types';

/**
 * Run states for the dev preview route, built by playing the real reducer with scripted mission
 * results (so fixtures can never drift from the real state shape).
 */
const SEED = 'fixture';

interface Script {
  /** Damage each survivor takes per mission. */
  damage: number;
  /** Shots per mission (<= 2 earns the silent bonus). */
  shots: number;
  /** Soldier ids that die, by mission index. */
  deaths?: Record<number, number[]>;
  /** Mission index where the whole squad falls. */
  wipeAt?: number;
}

function fakeResult(run: RunState, index: number, s: Script): MissionResult {
  const wipe = s.wipeAt === index;
  const dead = new Set(wipe ? run.roster.map((x) => x.id) : (s.deaths?.[index] ?? []));
  const survivors = run.roster
    .filter((x) => !dead.has(x.id))
    .map((x) => ({
      id: x.id,
      hp: Math.max(1, x.hp - s.damage),
      ammo: { loaded: x.ammo.loaded, spare: Math.max(0, x.ammo.spare - (s.shots > 2 ? 1 : 0)) },
      kills: s.shots > 2 ? 2 : 0,
    }));
  const kills = s.shots > 2 ? Math.round(s.shots / 3) : 0;
  return {
    outcome: wipe ? 'failed' : 'success',
    durationSeconds: 150 + index * 25,
    stats: { shots: s.shots, hits: Math.round(s.shots * 0.6), kills, damageTaken: s.damage * run.roster.length, roundsSpent: s.shots },
    survivors,
    itemRecovered: !wipe,
    medkitsLeft: run.pack.resources.medkit,
  };
}

/** Plays the run until `stop` says so (checked before every action). Picks node kinds in order of `prefer`. */
function play(s: Script, stop: (run: RunState) => boolean, prefer: RunNodeKind[] = ['mission', 'final']): RunState {
  let run = createRun(SEED);
  let missions = 0;
  for (let guard = 0; guard < 100 && !stop(run); guard++) {
    switch (run.phase) {
      case 'map': {
        const nodes = run.map[run.position.layer];
        const node = prefer.map((k) => nodes.find((n) => n.kind === k)).find(Boolean) ?? nodes[0];
        run = applyRunAction(run, { type: 'ChooseNode', nodeId: node.id });
        break;
      }
      case 'briefing':
        run = applyRunAction(run, { type: 'StartMission' });
        break;
      case 'mission':
        run = applyRunAction(run, { type: 'CompleteMission', result: fakeResult(run, missions++, s) });
        break;
      case 'camp':
        run = applyRunAction(run, { type: 'Continue' });
        break;
      case 'cache':
        run = applyRunAction(run, { type: 'CachePick', option: 'ammo' });
        break;
      case 'result':
        run = applyRunAction(run, { type: 'Continue' });
        break;
      default:
        return run;
    }
  }
  return run;
}

const CALM: Script = { damage: 12, shots: 14 };

export const RUN_FIXTURES = {
  runMap: () => play(CALM, (r) => r.phase === 'map' && r.position.layer === 2),
  briefing: () => play(CALM, (r) => r.phase === 'briefing' && r.position.layer === 1),
  result: () => play({ damage: 18, shots: 2 }, (r) => r.phase === 'result' && r.position.layer === 1),
  camp: () => play({ damage: 35, shots: 20 }, (r) => r.phase === 'camp', ['camp', 'mission', 'final']),
  cache: () => play(CALM, (r) => r.phase === 'cache', ['cache', 'mission', 'final']),
  'runEnd-won': () => play({ ...CALM, deaths: { 2: [3] } }, () => false),
  'runEnd-lost': () => play({ damage: 30, shots: 30, deaths: { 1: [2] }, wipeAt: 3 }, () => false),
} satisfies Record<string, () => RunState>;

export type RunFixture = keyof typeof RUN_FIXTURES;

/** A run whose first soldier is rank 3 with armour and a suppressor, and an armory to equip from (sheet preview). */
export function veteranRun(run: RunState): RunState {
  const roster = run.roster.map((s, i) =>
    i === 0 ? refreshMaxHp({ ...s, rank: 3, xp: 20, traits: ['steadyHands' as const], equipment: { ...s.equipment, armor: 'vest-light' as const, utility: ['suppressor' as const, null] } }) : s,
  );
  return { ...run, roster, pack: { ...run.pack, items: ['scope', 'ext-mag', 'field-bandage', 'vest-heavy', 'scope'] } };
}
