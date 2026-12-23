import { RUN } from '../../src/data/run';
import { runMission } from '../../src/sim/run/missionSetup';
import { applyRunAction, createRun, currentNode } from '../../src/sim/run/reducer';
import { cacheOptions } from '../../src/sim/run/rewards';
import { ammoPct, hpPct } from '../../src/sim/run/roster';
import type { RunNode, RunState } from '../../src/sim/run/types';
import { playMission } from './missionBot';

/** Node-choice styles, rotated across runs so different routes get exercised. */
export type Style = 'safe' | 'greedy' | 'supply';

function chooseNode(run: RunState, nodes: RunNode[], style: Style): RunNode {
  const missions = nodes.filter((n) => n.mission);
  const others = nodes.filter((n) => !n.mission);
  const risk = (n: RunNode) => n.risk;
  const lowAmmo = ammoPct(run.roster) < 0.5;
  const hurt = hpPct(run.roster) < 0.6;
  if (style === 'supply' && others.length) return others[0];
  if (style === 'safe' && (lowAmmo || hurt) && others.length) return others[0];
  if (style === 'greedy') {
    const wanted = run.roster.length < 4 ? 'survivor' : lowAmmo ? 'ammo' : 'medkits';
    const hit = missions.find((n) => n.reward?.kind === wanted);
    if (hit) return hit;
  }
  return [...(missions.length ? missions : nodes)].sort((a, b) => risk(a) - risk(b))[0];
}

export interface RunReport {
  seed: string;
  style: Style;
  outcome: string;
  endedAtLayer: number;
  missionsCleared: number;
  fallen: number;
  ammoAtFinalStart: number | null;
  ammoEnd: number;
  hpEnd: number;
  minutes: number;
  run: RunState;
}

export function playRun(seed: string, style: Style): RunReport {
  let run = createRun(seed);
  let seconds = 0;
  let ammoAtFinalStart: number | null = null;
  for (let guard = 0; guard < 200 && run.phase !== 'won' && run.phase !== 'lost'; guard++) {
    switch (run.phase) {
      case 'map':
        run = applyRunAction(run, { type: 'ChooseNode', nodeId: chooseNode(run, run.map[run.position.layer], style).id });
        break;
      case 'briefing':
        run = applyRunAction(run, { type: 'StartMission' });
        if (currentNode(run)?.kind === 'final') ammoAtFinalStart = ammoPct(run.roster);
        break;
      case 'mission': {
        const m = runMission(run);
        if (!m) throw new Error('no mission');
        const result = playMission(m);
        seconds += result.durationSeconds;
        run = applyRunAction(run, { type: 'CompleteMission', result });
        break;
      }
      case 'camp':
        run = applyRunAction(run, { type: 'CampRest' });
        for (const s of [...run.roster].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)) {
          if (run.pack.resources.medkit > 0 && s.hp < s.maxHp * 0.6) run = applyRunAction(run, { type: 'CampHeal', soldierId: s.id });
        }
        run = applyRunAction(run, { type: 'Continue' });
        break;
      case 'cache': {
        const opts = cacheOptions(run, currentNode(run)?.tier ?? 1).map((o) => o.kind);
        const want = ammoPct(run.roster) < 0.6 ? 'ammo' : run.roster.length < RUN.maxRoster ? 'survivor' : 'medkits';
        run = applyRunAction(run, { type: 'CachePick', option: opts.includes(want) ? want : opts[0] });
        break;
      }
      case 'result':
        run = applyRunAction(run, { type: 'Continue' });
        break;
    }
  }
  const end = run.log.find((e) => e.type === 'end');
  return {
    seed, style,
    outcome: run.phase,
    endedAtLayer: run.position.layer + 1,
    missionsCleared: end && end.type === 'end' ? end.missionsCleared : 0,
    fallen: run.fallen.length,
    ammoAtFinalStart,
    ammoEnd: ammoPct(run.roster),
    hpEnd: hpPct(run.roster),
    minutes: seconds / 60,
    run,
  };
}
