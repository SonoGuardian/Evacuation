import { getWeapon } from '../../data/weapons';
import { RUN } from '../../data/run';
import { type ResourceId, type Resources, addResources, ammoResource, emptyResources, getResource } from '../../data/resources';
import { ammoPct, heal, hpPct, startingRoster, topUpAmmo, weaponOf } from './roster';
import { applyReward, cacheOptions, earnedReward, isSilent, rollGear } from './rewards';
import { EQUIP_PHASES, equip, unequip } from './equip';
import { renameSoldier } from './rename';
import { cleanIdentity, setSquadIdentity } from './squadIdentity';
import { applyDevAction } from './devRun';
import { awardMissionXp } from './xp';
import { updateRecord } from './serviceRecord';
import { generateRunMap } from './runMap';
import type { MissionResult, RunAction, RunLogEntry, RunNode, RunState, SoldierState, SquadIdentity } from './types';

/** A fresh run: the starting four, 2 medkits, 2 reserve magazines per weapon class in the squad. */
export function createRun(seed: string, callsigns: Readonly<Record<string, string>> = {}, squad: Partial<SquadIdentity> = {}): RunState {
  const roster = startingRoster(seed, callsigns);
  const reserve = emptyResources();
  for (const s of roster) reserve[ammoResource(weaponOf(s))] = RUN.startReserveMagsPerClass;
  reserve.medkit = RUN.startMedkits;
  return {
    version: RUN.saveVersion,
    seed,
    roster,
    fallen: [],
    pack: { resources: reserve, items: [] },
    map: generateRunMap(seed),
    position: { layer: 0, nodeId: null },
    phase: 'map',
    log: [],
    lastResult: null,
    camp: null,
    missionStart: null,
    squad: cleanIdentity(squad),
  };
}

/** The node the run is on (chosen in the current layer), if any. */
export function currentNode(run: RunState): RunNode | undefined {
  return run.map[run.position.layer]?.find((n) => n.id === run.position.nodeId);
}

export function missionsCleared(run: RunState): number {
  return run.log.filter((e) => e.type === 'mission' && e.outcome === 'success').length;
}

/**
 * Pure run reducer. Returns a new state; invalid actions (wrong phase, unknown id, nothing to spend)
 * return the same state object unchanged.
 */
export function applyRunAction(run: RunState, action: RunAction): RunState {
  const over = run.phase === 'won' || run.phase === 'lost';
  switch (action.type) {
    case 'StartRun':
      return createRun(action.seed, action.callsigns, action.squad);
    case 'SetSquadIdentity':
      return setSquadIdentity(run, action);
    case 'RenameSoldier':
      return renameSoldier(run, action.soldierId, action.callsign);
    case 'ChooseNode':
      return run.phase === 'map' || run.phase === 'briefing' ? chooseNode(run, action.nodeId) : run;
    case 'Back':
      return run.phase === 'briefing' ? { ...run, phase: 'map', position: { ...run.position, nodeId: null } } : run;
    case 'StartMission':
      return run.phase === 'briefing' ? startMission(run) : run;
    case 'CompleteMission':
      return run.phase === 'mission' ? completeMission(run, action.result) : run;
    case 'CampRest': {
      if (run.phase !== 'camp' || !run.camp || run.camp.rested) return run;
      const pct = RUN.campRestHealPct + (run.provisioned?.effects?.campHealBonus ?? 0); // Infirmary (13d)
      return { ...run, roster: run.roster.map((s) => heal(s, pct)), camp: { ...run.camp, rested: true } };
    }
    case 'ShiftMags':
      return shiftMags(run, action.soldierId, action.delta);
    case 'Retreat':
      if (run.phase !== 'map' || !run.provisioned) return run;
      return end(addLog({ ...run, retreated: true }, { type: 'retreat', layer: run.position.layer }), 'retreated');
    case 'CampHeal': {
      const target = run.roster.find((s) => s.id === action.soldierId);
      if (run.phase !== 'camp' || !run.camp || !target || run.pack.resources.medkit <= 0 || target.hp >= target.maxHp) return run;
      return {
        ...run,
        roster: run.roster.map((s) => (s.id === target.id ? heal(s, RUN.campMedkitHealPct) : s)),
        pack: { ...run.pack, resources: { ...run.pack.resources, medkit: run.pack.resources.medkit - 1 } },
        camp: { ...run.camp, medkitsUsed: run.camp.medkitsUsed + 1 },
      };
    }
    case 'CachePick': {
      const node = currentNode(run);
      const option = node && cacheOptions(run, node.tier).find((o) => o.kind === action.option);
      if (run.phase !== 'cache' || !node || !option) return run;
      const paid = applyReward(run, option, 'cache', run.position.layer);
      const logged = addLog(paid, { type: 'cache', picked: option.kind });
      return advance(option.itemId ? addLog(logged, { type: 'gear', itemId: option.itemId, from: 'cache' }) : logged);
    }
    case 'Continue':
      if (run.phase === 'result') return advance(run);
      if (run.phase === 'camp' && run.camp) {
        return advance(addLog(run, { type: 'camp', rest: run.camp.rested, medkitsUsed: run.camp.medkitsUsed }));
      }
      return run;
    case 'Abandon':
      return over ? run : end(run, 'abandoned');
    case 'Equip': {
      const next = equip(run, action.soldierId, action.slot, action.index ?? 0, action.itemId);
      return next === run ? run : addLog(next, { type: 'equip', soldierId: action.soldierId, itemId: action.itemId, slot: action.slot, on: true });
    }
    case 'Unequip': {
      const before = run.roster.find((s) => s.id === action.soldierId)?.equipment;
      const itemId = action.slot === 'armor' ? before?.armor : before?.utility[action.index ?? 0];
      const next = unequip(run, action.soldierId, action.slot, action.index ?? 0);
      return next === run || !itemId ? run : addLog(next, { type: 'equip', soldierId: action.soldierId, itemId, slot: action.slot, on: false });
    }
    case 'SetFireMode':
      if (over || !run.roster.some((s) => s.id === action.soldierId)) return run;
      return { ...run, roster: run.roster.map((s) => (s.id === action.soldierId ? { ...s, fireMode: action.mode } : s)) };
    case 'DevAddMedkits':
      return over ? run : { ...run, pack: { ...run.pack, resources: { ...run.pack.resources, medkit: run.pack.resources.medkit + 3 } } };
    case 'DevAddAmmo': {
      if (over) return run;
      const reserve = { ...run.pack.resources };
      for (const s of run.roster) reserve[ammoResource(weaponOf(s))] += 2;
      return { ...run, pack: { ...run.pack, resources: reserve } };
    }
    case 'DevAddXp':
    case 'DevPromote':
    case 'DevGiveItem':
    case 'DevSetAttribute':
      return applyDevAction(run, action);
    case 'DevSkipToFinal':
      if (run.phase !== 'map') return run;
      return { ...run, position: { layer: run.map.length - 1, nodeId: null } };
    case 'DevWinRun':
      return over ? run : end(run, 'won');
  }
}

function chooseNode(run: RunState, nodeId: string): RunState {
  const layer = run.map[run.position.layer] ?? [];
  const node = layer.find((n) => n.id === nodeId);
  if (!node) return run;
  const position = { layer: run.position.layer, nodeId };
  if (node.kind === 'mission' || node.kind === 'final') return { ...run, position, phase: 'briefing' };
  const chosen = addLog({ ...run, position }, nodeLog(run, node));
  if (node.kind === 'camp') {
    // The quartermaster hands out one piece of gear on arrival (TASK 11c).
    const item = RUN.campGivesItem ? rollGear(run, 'camp', run.position.layer) : null;
    const camp = { ...chosen, phase: 'camp' as const, camp: { rested: false, medkitsUsed: 0, item } };
    return item ? addLog({ ...camp, pack: { ...camp.pack, items: [...camp.pack.items, item] } }, { type: 'gear', itemId: item, from: 'camp' }) : camp;
  }
  return { ...chosen, phase: 'cache' };
}

function startMission(run: RunState): RunState {
  const node = currentNode(run);
  if (!node || !node.mission) return run;
  const { roster, reserve } = topUpAmmo(run.roster, run.pack.resources);
  return addLog(
    {
      ...run,
      roster,
      pack: { ...run.pack, resources: reserve },
      phase: 'mission',
      missionStart: { ammoPct: ammoPct(roster), hpPct: hpPct(roster) },
    },
    nodeLog(run, node),
  );
}

function completeMission(run: RunState, result: MissionResult): RunState {
  const node = currentNode(run);
  if (!node) return run;
  const alive = new Map(result.survivors.map((s) => [s.id, s]));
  const roster: SoldierState[] = [];
  const fallenIds: number[] = [];
  for (const s of run.roster) {
    const r = alive.get(s.id);
    if (!r) {
      fallenIds.push(s.id);
      continue;
    }
    const back = { ...s, hp: r.hp, ammo: { ...r.ammo }, kills: s.kills + r.kills, missions: s.missions + 1 };
    roster.push(heal(back, RUN.postMissionHealPct));
  }
  const silentRun = isSilent(result);
  const xp = awardMissionXp(roster, result, node.tier, silentRun);
  const ctx = { missionIndex: run.log.filter((e) => e.type === 'mission').length + 1, nodeId: node.id, result, silent: silentRun, awards: xp.awards };
  const withRecords = xp.roster.map((s) => ({ ...s, record: updateRecord(run.roster.find((b) => b.id === s.id) ?? s, s, ctx) }));
  const fallen = [
    ...run.fallen,
    ...run.roster.filter((s) => fallenIds.includes(s.id)).map((s) => ({ soldier: { ...s, hp: 0, record: updateRecord(s, null, ctx) }, nodeId: node.id })),
  ];
  const medkit = result.medkitsLeft ?? run.pack.resources.medkit;
  let reserve = { ...run.pack.resources, medkit };
  // The stash is only brought home on success (TASK 8c). Banked materials wait for BankMissionLoot (13f).
  const split = splitBanked(result.outcome === 'success' ? (result.stash ?? {}) : {});
  reserve = addResources(reserve, split.carried);
  // Gear found comes home on success too; a fallen soldier's equipment is lost with them (TASK 11c).
  const gear = result.outcome === 'success' ? (result.gear ?? []) : [];
  let next: RunState = { ...run, roster: withRecords, fallen, pack: { resources: reserve, items: [...run.pack.items, ...gear] } };
  if (Object.keys(split.banked).length > 0) next = { ...next, toBank: addPartial(run.toBank ?? {}, split.banked) };
  const reward = earnedReward(node, result);
  if (reward) next = applyReward(next, reward, node.id);
  const silent = silentRun;
  next = addLog(next, {
    type: 'mission',
    nodeId: node.id,
    outcome: result.outcome,
    durationSeconds: result.durationSeconds,
    ...result.stats,
    silent,
    casualties: fallenIds.length,
    ammoPctAtStart: round2(run.missionStart?.ammoPct ?? 0),
    ammoPctAtEnd: round2(ammoPct(roster)),
    hpPctAtStart: round2(run.missionStart?.hpPct ?? 0),
    hpPctAtEnd: round2(hpPct(roster)),
    found: result.outcome === 'success' ? (result.foundItems ?? 0) : 0,
    paid: reward && reward.kind !== 'survivor' ? reward.amount : 0,
    ...(result.load ? { haulPeakKg: result.load.haulPeakKg, lootRefusedKg: result.load.lootRefusedKg, encumbrance: result.load.encumbrance } : {}),
  });
  for (const itemId of gear) next = addLog(next, { type: 'gear', itemId, from: 'mission' });
  for (const a of xp.awards) next = addLog(next, { type: 'xp', soldierId: a.soldierId, gained: a.gained.total, rankFrom: a.rankFrom, rankTo: a.rankTo });
  next = { ...next, missionStart: null, lastResult: { result: withoutReport(result), reward, silent, fallen: fallenIds, xp: xp.awards } };
  if (result.outcome === 'failed' || roster.length === 0) return end(next, 'lost');
  if (node.kind === 'final') return end(next, 'won');
  return { ...next, phase: 'result' };
}

/** Next layer, back on the map. */
function advance(run: RunState): RunState {
  return { ...run, phase: 'map', position: { layer: run.position.layer + 1, nodeId: null }, camp: null, lastResult: null };
}

function end(run: RunState, outcome: 'won' | 'lost' | 'abandoned' | 'retreated'): RunState {
  const done = addLog(run, {
    type: 'end',
    outcome,
    missionsCleared: missionsCleared(run),
    fallenCount: run.fallen.length,
    seed: run.seed,
  });
  return { ...done, phase: outcome === 'won' ? 'won' : 'lost' };
}

function nodeLog(run: RunState, node: RunNode): RunLogEntry {
  return {
    type: 'node',
    layer: run.position.layer,
    nodeId: node.id,
    kind: node.kind,
    tier: node.tier,
    objective: node.mission?.objective ?? null,
    reward: node.reward,
    chosenAmong: run.map[run.position.layer]?.length ?? 0,
  };
}

function addLog(run: RunState, entry: RunLogEntry): RunState {
  return { ...run, log: [...run.log, entry] };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** The saved run keeps results small: the detailed report lives only on the mission end screen. */
function withoutReport(result: MissionResult): MissionResult {
  const { report: _r, ...rest } = result;
  return rest;
}

/** Move whole spare magazines between a soldier and the pack (13e redistribution); totals are kept. */
function shiftMags(run: RunState, soldierId: number, delta: number): RunState {
  const s = run.roster.find((x) => x.id === soldierId);
  if (!s || !EQUIP_PHASES.includes(run.phase) || !Number.isInteger(delta) || delta === 0) return run;
  const id = ammoResource(weaponOf(s));
  const cap = getWeapon(weaponOf(s)).spareMagazines;
  const spare = s.ammo.spare + delta;
  const pack = run.pack.resources[id] - delta;
  if (spare < 0 || spare > cap || pack < 0) return run;
  return {
    ...run,
    roster: run.roster.map((x) => (x.id === soldierId ? { ...x, ammo: { ...x.ammo, spare } } : x)),
    pack: { ...run.pack, resources: { ...run.pack.resources, [id]: pack } },
  };
}

/** Banked materials (scrap, parts, rations, intel) apart from what the squad carries on. */
function splitBanked(stash: Partial<Resources>): { banked: Partial<Resources>; carried: Partial<Resources> } {
  const banked: Partial<Resources> = {};
  const carried: Partial<Resources> = {};
  for (const [id, n] of Object.entries(stash) as [ResourceId, number][]) {
    if (!n) continue;
    if (getResource(id).banked) banked[id] = n;
    else carried[id] = n;
  }
  return { banked, carried };
}

function addPartial(a: Partial<Resources>, b: Partial<Resources>): Partial<Resources> {
  const out = { ...a };
  for (const [id, n] of Object.entries(b) as [ResourceId, number][]) out[id] = (out[id] ?? 0) + n;
  return out;
}
