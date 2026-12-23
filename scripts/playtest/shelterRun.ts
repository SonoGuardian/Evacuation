import { RUN } from '../../src/data/run';
import { MODULES, type ModuleId } from '../../src/data/modules';
import { applyBaseAction, canAfford, craftAllowance, nextLevelCost, nextSlotCost } from '../../src/sim/base/actions';
import { bankMissionLoot, bankingOverflow } from '../../src/sim/base/bank';
import { autoFill, checkPlan, planResources, squadOptions, startExpedition } from '../../src/sim/base/provision';
import { squadSizeCap } from '../../src/sim/base/effects';
import { settleRun } from '../../src/sim/base/settle';
import type { BaseState } from '../../src/sim/base/types';
import { runMission } from '../../src/sim/run/missionSetup';
import { applyRunAction, currentNode } from '../../src/sim/run/reducer';
import { cacheOptions } from '../../src/sim/run/rewards';
import { ammoPct, hpPct } from '../../src/sim/run/roster';
import type { RunNode, RunState, SoldierState } from '../../src/sim/run/types';
import { type ShelterMissionOut, playShelterMission } from './shelterMission';

/** One expedition of the shelter campaign bot (TASK 13h): provision, play, bank, settle. */
export interface ExpeditionReport {
  outcome: 'won' | 'retreated' | 'lost';
  missions: ShelterMissionOut[];
  /** Materials brought home (banked plus what full storage turned away). */
  banked: Record<string, number>;
  overflow: Record<string, number>;
  magsBroughtShare: number;
  rationsShort: boolean;
  run: RunState;
}

/** Build/upgrade priority between runs; expands slots when EP allows. */
const PLAN: (ModuleId | 'expand')[] = ['workshop', 'pantry', 'expand', 'barracks', 'storage', 'watchpost', 'infirmary', 'workshop', 'expand', 'commandPost'];

export function improveBase(base: BaseState): BaseState {
  let b = base;
  for (const step of PLAN) {
    if (step === 'expand') {
      const ep = nextSlotCost(b);
      if (ep !== null && b.expansionPoints >= ep) b = applyBaseAction(b, { type: 'ExpandSlots' });
      continue;
    }
    const built = b.modules.find((m) => m.id === step);
    if (!built) {
      const slot = Array.from({ length: b.slots }, (_, i) => i + 1).find((s) => !b.modules.some((m) => m.slot === s));
      if (slot !== undefined && canAfford(b.stock, MODULES[step].cost[0])) b = applyBaseAction(b, { type: 'Build', moduleId: step, slot });
    } else {
      const cost = nextLevelCost(b, step);
      if (cost && canAfford(b.stock, cost)) b = applyBaseAction(b, { type: 'Upgrade', moduleId: step });
    }
  }
  for (const r of ['mag-rifle', 'mag-pdw', 'mag-dmr']) while (craftAllowance(b, r) > 0 && applyBaseAction(b, { type: 'Craft', recipeId: r, count: 1 }) !== b) b = applyBaseAction(b, { type: 'Craft', recipeId: r, count: 1 });
  return b;
}

/** Any build or upgrade affordable right now? */
export function anyUpgradeAffordable(b: BaseState): boolean {
  return (Object.keys(MODULES) as ModuleId[]).some((id) => {
    const built = b.modules.some((m) => m.id === id);
    const cost = built ? nextLevelCost(b, id) : MODULES[id].cost[0];
    const room = built || b.modules.filter((m) => m.slot !== 'core').length < b.slots;
    return !!cost && room && canAfford(b.stock, cost);
  });
}

function chooseNode(run: RunState, nodes: RunNode[]): RunNode {
  const missions = nodes.filter((n) => n.mission);
  const others = nodes.filter((n) => !n.mission);
  if ((ammoPct(run.roster) < 0.35 || hpPct(run.roster) < 0.55) && others.length) return others[0];
  return [...(missions.length ? missions : nodes)].sort((a, b) => a.risk - b.risk)[0];
}

export function playExpedition(base0: BaseState, seed: string): { base: BaseState; report: ExpeditionReport } {
  let base = base0;
  const chosen = autoFill(base, draft(squadOptions(base, seed), squadSizeCap(base)));
  const need = planResources(chosen, base.stock);
  const ammoIds = ['ammo.rifle', 'ammo.dmr', 'ammo.pdw'] as const;
  const stockMags = ammoIds.reduce((a, id) => a + base.stock[id], 0);
  const magsBroughtShare = stockMags > 0 ? ammoIds.reduce((a, id) => a + need[id], 0) / stockMags : 0;
  const rationsShort = checkPlan(base, chosen).rationsShort > 0;
  const started = startExpedition(base, chosen, seed);
  if (!started) throw new Error(`cannot start: ${JSON.stringify(checkPlan(base, chosen))} soldiers ${chosen.soldiers.length} bench ${squadOptions(base, seed).length} stock ${JSON.stringify(base.stock)}`);
  base = started.base;
  let run = started.run;
  const missions: ShelterMissionOut[] = [];
  for (let guard = 0; guard < 200 && run.phase !== 'won' && run.phase !== 'lost'; guard++) {
    switch (run.phase) {
      case 'map': {
        const noAmmo = ammoPct(run.roster) < 0.12 && ['ammo.rifle', 'ammo.dmr', 'ammo.pdw'].every((id) => run.pack.resources[id as 'ammo.rifle'] === 0);
        const risky = run.position.layer >= 2 && (hpPct(run.roster) < 0.5 || noAmmo || run.roster.length < 3);
        run = risky ? applyRunAction(run, { type: 'Retreat' }) : applyRunAction(run, { type: 'ChooseNode', nodeId: chooseNode(run, run.map[run.position.layer]).id });
        break;
      }
      case 'briefing':
        run = applyRunAction(run, { type: 'StartMission' });
        break;
      case 'mission': {
        const m = runMission(run)!;
        const out = playShelterMission(m);
        missions.push(out);
        run = applyRunAction(run, { type: 'CompleteMission', result: out.result });
        const b = bankMissionLoot(base, run);
        if (b) {
          base = b.base;
          run = b.run;
        }
        break;
      }
      case 'camp':
        run = applyRunAction(run, { type: 'CampRest' });
        for (const s of [...run.roster].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)) if (run.pack.resources.medkit > 0 && s.hp < s.maxHp * 0.6) run = applyRunAction(run, { type: 'CampHeal', soldierId: s.id });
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
  const settled = settleRun(base, run)!;
  return {
    base: settled.base,
    report: { outcome: settled.summary.outcome, missions, banked: broughtHome(settled.run), overflow: bankingOverflow(settled.run) as Record<string, number>, magsBroughtShare, rationsShort, run: settled.run },
  };
}

/** Draft: the first soldiers in order, swapping the last pick for a medic if none was chosen. */
function draft(options: SoldierState[], size: number): SoldierState[] {
  const picked = options.slice(0, size);
  if (!picked.some((s) => s.role === 'medic')) {
    const medic = options.find((s) => s.role === 'medic');
    if (medic && picked.length > 0) picked[picked.length - 1] = medic;
  }
  return picked;
}

function broughtHome(run: RunState): Record<string, number> {
  const out: Record<string, number> = { ...(run.banked ?? {}) } as Record<string, number>;
  for (const [id, n] of Object.entries(bankingOverflow(run))) out[id] = (out[id] ?? 0) + (n ?? 0);
  return out;
}
