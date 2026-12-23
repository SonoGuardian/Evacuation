import { SIM_CONFIG } from '../../src/data/sim';
import { resourcesWeight } from '../../src/data/resources';
import { STARTING_SQUAD } from '../../src/data/soldiers';
import { moveTo, search, setFireMode, setGait, useMedkit } from '../../src/sim/commands';
import { SimController } from '../../src/sim/controller';
import { haulCapacity } from '../../src/sim/load';
import { extractMissionResult } from '../../src/sim/run/result';
import type { RunMission } from '../../src/sim/run/missionSetup';
import type { MissionResult } from '../../src/sim/run/types';
import { isAlive } from '../../src/sim/unit';
import { createWorld, type World } from '../../src/sim/world';
import { closest, nextContainer, objectiveGoal } from './missionBots';

/**
 * Shelter-run mission bot (TASK 13h): a careful looter. Sneaks with fire mode Hold (Free once
 * something chases), searches the nearest containers while there is time and room to carry, then
 * does the objective. When a search leaves loot behind it stops looting (a player would decide
 * what to drop; the bot just keeps what it has).
 */
const TPS = SIM_CONFIG.ticksPerSecond;
const TICK_LIMIT = TPS * 60 * 10;
const BUDGET: Record<string, number> = { block: 120, district: 200 };

export interface ShelterMissionOut {
  result: MissionResult;
  /** Free haul capacity at the start (kg) and the haul weight at the end. */
  freeAtStartKg: number;
  haulAtEndKg: number;
  mapKind: 'block' | 'district' | 'final';
  /** Containers on the map, searched by the bot, and the material weight they held at the start. */
  containers: number;
  searched: number;
  materialKgOnMap: number;
  seconds: number;
}

export function playShelterMission(m: RunMission): ShelterMissionOut {
  const ctl = new SimController(createWorld(m.seed, m.mission, STARTING_SQUAD, { roster: m.roster, medkits: m.medkits, shelter: m.shelter, packKg: m.packKg, watchpost: m.watchpost }), SIM_CONFIG);
  const w = ctl.world;
  const ids = () => w.units.filter(isAlive).map((u) => u.id);
  const freeAtStartKg = haulCapacity(w);
  const materialKgOnMap = w.containers.reduce((a, c) => a + resourcesWeight(c.contents), 0);
  const mapKind = m.mission.objective.type === 'hold' ? 'final' : m.mission.id.startsWith('district') ? 'district' : 'block';
  const looting = mapKind !== 'final';
  ctl.issue(setGait(ids(), 'sneak'));
  ctl.issue(setFireMode(ids(), 'hold'));
  const budget = looting ? (BUDGET[mapKind] ?? 150) * TPS : 0;
  let loud = false;
  let full = false;
  const unreachable = new Set<number>();
  for (let t = 0; t < TICK_LIMIT && !w.outcome; t++) {
    if (t % 10 === 0) {
      if (!loud && w.zombies.some((z) => isAlive(z) && z.targetId !== null)) {
        loud = true;
        ctl.issue(setFireMode(ids(), 'free'));
      }
      heal(ctl, w);
      if (!full && w.events.some((e) => e.type === 'TooHeavy')) full = true;
      const busy = w.units.some((u) => isAlive(u) && (u.path.length > 0 || u.search));
      if (!busy && ctl.pendingCommands.length === 0) {
        const c = t < budget && !full && haulCapacity(w) > 0.5 ? nextContainer(w, unreachable) : null;
        if (c) {
          const nearest = closest(w, { x: c.x + 0.5, y: c.y + 0.5 });
          if (nearest !== null) {
            ctl.issue(search(nearest, c.id));
            const others = ids().filter((id) => id !== nearest);
            if (others.length) ctl.issue(moveTo(others, { x: c.x, y: c.y }));
          }
        } else {
          if (!loud) ctl.issue(setGait(ids(), 'walk'));
          const goal = objectiveGoal(w);
          if (goal) ctl.issue(moveTo(ids(), goal));
        }
      }
    }
    ctl.tick();
  }
  const result = extractMissionResult(w);
  const searched = w.containers.filter((c) => c.state !== 'closed').length;
  return { result, freeAtStartKg, haulAtEndKg: result.load?.haulPeakKg ?? 0, mapKind, containers: w.containers.length, searched, materialKgOnMap, seconds: w.tick / TPS };
}

function heal(ctl: SimController, w: World): void {
  if (w.medkits !== null && w.medkits <= 0) return;
  const medic = w.units.find((u) => isAlive(u) && u.roleId === 'medic' && !u.heal);
  const wounded = w.units.filter((u) => isAlive(u) && u.hp < u.maxHp * 0.5).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (medic && wounded && !w.units.some((u) => u.heal?.targetId === wounded.id)) ctl.issue(useMedkit(medic.id, wounded.id));
}
