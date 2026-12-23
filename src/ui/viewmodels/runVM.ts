import { RESOURCES, type ResourceDef, totalAmmo } from '../../data/resources';
import { RUN, RUN_LAYOUT } from '../../data/run';
import { getWeapon } from '../../data/weapons';
import { t } from '../../i18n/en';
import { currentNode, missionsCleared } from '../../sim/run/reducer';
import { heal, topUpAmmo, weaponOf } from '../../sim/run/roster';
import type { RunLogEntry, RunNode, RunState, SoldierState } from '../../sim/run/types';
import type { IconName } from '../theme/icons';
import { formatTime } from '../format/time';

const U = t.run.ui;
const E = t.run.endUi;

export const NODE_ICONS: Record<RunNode['kind'], IconName> = { mission: 'target', cache: 'cache', camp: 'camp', final: 'flag' };

export interface JourneyStep {
  layer: number;
  kind: RunNode['kind'];
  icon: IconName;
  label: string;
  risk: number;
  outcome: 'success' | 'failed' | 'done';
}

/** Nodes visited in order, with outcomes (from the run log). */
export function journey(run: RunState): JourneyStep[] {
  const steps: JourneyStep[] = [];
  for (const e of run.log) {
    if (e.type === 'node') {
      const node = run.map[e.layer]?.find((n) => n.id === e.nodeId);
      steps.push({
        layer: e.layer,
        kind: e.kind,
        icon: NODE_ICONS[e.kind],
        label: e.objective ? t.run.objectives[e.objective] : t.run.nodeKinds[e.kind],
        risk: node?.risk ?? 0,
        outcome: 'done',
      });
    } else if (e.type === 'mission' && steps.length > 0) {
      steps[steps.length - 1].outcome = e.outcome;
    }
  }
  return steps;
}

export interface CurvePoint {
  index: number;
  hp: number;
  ammo: number;
}

/** Squad HP % and ammo % at the start of each mission, plus the end state of the last one. */
export function resourceCurves(run: RunState): CurvePoint[] {
  const missions = run.log.filter((e): e is Extract<RunLogEntry, { type: 'mission' }> => e.type === 'mission');
  const points = missions.map((m, i) => ({ index: i, hp: m.hpPctAtStart, ammo: m.ammoPctAtStart }));
  const last = missions.at(-1);
  if (last) points.push({ index: missions.length, hp: last.hpPctAtEnd, ammo: last.ammoPctAtEnd });
  return points;
}

export function nodeName(run: RunState, nodeId: string): string {
  for (let i = 0; i < run.map.length; i++) {
    const node = run.map[i].find((n) => n.id === nodeId);
    if (node) return `${t.run.map.layer(i + 1)}, ${node.mission ? t.run.objectives[node.mission.objective] : t.run.nodeKinds[node.kind]}`;
  }
  return nodeId;
}

export interface RunEndVM {
  won: boolean;
  headline: string;
  summary: string;
  totals: [string, string][];
  survivors: { id: number; callsign: string; line: string }[];
  fallen: { id: number; callsign: string; line: string; where: string }[];
}

export function runEndVM(run: RunState): RunEndVM {
  const missions = run.log.filter((e): e is Extract<RunLogEntry, { type: 'mission' }> => e.type === 'mission');
  const end = run.log.find((e) => e.type === 'end');
  const abandoned = end?.type === 'end' && end.outcome === 'abandoned';
  const seconds = missions.reduce((a, m) => a + m.durationSeconds, 0);
  const lastFail = [...run.log].reverse().find((e) => e.type === 'node');
  const where = lastFail && lastFail.type === 'node' ? nodeName(run, lastFail.nodeId) : '';
  const won = run.phase === 'won';
  const R = E.totalsRows;
  return {
    won,
    headline: won ? E.evacuated : abandoned ? E.abandoned : E.lostAt(where),
    summary: E.summary(missionsCleared(run), run.fallen.length, formatTime(seconds)),
    totals: [
      [R.shots, String(missions.reduce((a, m) => a + m.shots, 0))],
      [R.kills, String(missions.reduce((a, m) => a + m.kills, 0))],
      [R.damage, String(missions.reduce((a, m) => a + m.damageTaken, 0))],
      [R.time, formatTime(seconds)],
      [R.silent, `${missions.filter((m) => m.silent).length} of ${missions.length}`],
      [R.found, String(missions.reduce((a, m) => a + (m.found ?? 0), 0))],
      [R.paid, String(missions.reduce((a, m) => a + (m.paid ?? 0), 0))],
    ],
    survivors: run.roster.map((s) => ({ id: s.id, callsign: s.callsign, line: `${t.soldier.ranks[s.rank]}, ${E.soldierLine(t.roles[s.role].name, s.missions, s.kills)}` })),
    fallen: run.fallen.map((f) => ({
      id: f.soldier.id,
      callsign: f.soldier.callsign,
      line: `${t.soldier.ranks[f.soldier.rank]}, ${E.memorialLine(t.roles[f.soldier.role].name, f.soldier.missions, f.soldier.kills)}`,
      where: E.diedAt(nodeName(run, f.nodeId)),
    })),
  };
}

export interface SquadSummary {
  alive: number;
  hpPct: number;
  mags: number;
  medkits: number;
}

/**
 * Resources to list for a run, in registry order: ammo for weapon classes the squad uses or that is
 * held (in any of the given states), and every non-ammo resource.
 */
export function shownResources(run: RunState, ...others: readonly RunState[]): ResourceDef[] {
  const used = new Set(run.roster.map(weaponOf));
  return RESOURCES.filter(
    (r) => !r.banked && (r.kind !== 'ammo' || (r.weaponClass !== undefined && used.has(r.weaponClass)) || [run, ...others].some((s) => s.pack.resources[r.id] > 0)),
  );
}

/** The always-visible strip: soldiers alive, average HP, magazines (carried + reserve), medkits. */
export function squadSummary(run: RunState): SquadSummary {
  const hp = run.roster.reduce((a, s) => a + s.hp, 0);
  const max = run.roster.reduce((a, s) => a + s.maxHp, 0);
  const carried = run.roster.reduce((a, s) => a + s.ammo.spare + (s.ammo.loaded > 0 ? 1 : 0), 0);
  const reserve = totalAmmo(run.pack.resources);
  return { alive: run.roster.length, hpPct: max > 0 ? Math.round((100 * hp) / max) : 0, mags: carried + reserve, medkits: run.pack.resources.medkit };
}

/** What changed since the previous screen: per soldier HP, joined soldiers, reserve. */
export function squadChanges(prev: RunState | null, next: RunState): { soldiers: Record<number, string[]>; reserve: string[] } {
  const soldiers: Record<number, string[]> = {};
  const reserve: string[] = [];
  if (!prev) return { soldiers, reserve };
  for (const s of next.roster) {
    const before = prev.roster.find((p) => p.id === s.id);
    if (!before) soldiers[s.id] = [U.change.joined];
    else if (s.hp !== before.hp) soldiers[s.id] = [U.change.hp(s.hp - before.hp)];
  }
  for (const r of RESOURCES) {
    const d = next.pack.resources[r.id] - prev.pack.resources[r.id];
    if (d !== 0) reserve.push(U.change.resource(d, t.resources[r.id].short));
  }
  return { soldiers, reserve };
}

/** Plain-word warnings for the briefing: magazines after the automatic top-up, badly hurt soldiers. */
export function briefingWarnings(run: RunState): string[] {
  const out: string[] = [];
  const after = topUpAmmo(run.roster, run.pack.resources).roster;
  for (const s of after) {
    const cap = getWeapon(weaponOf(s)).spareMagazines;
    if (s.ammo.spare < cap) out.push(U.shortMags(t.roles[s.role].name, s.callsign, s.ammo.spare, cap));
  }
  for (const s of run.roster) {
    const pct = Math.round((100 * s.hp) / s.maxHp);
    if (pct <= 40) out.push(U.lowHp(s.callsign, pct));
  }
  return out;
}

/** HP after a camp medkit, for the preview on the button. */
export function healPreview(s: SoldierState): number {
  return heal(s, RUN.campMedkitHealPct).hp;
}

export function restPreview(s: SoldierState): number {
  return heal(s, RUN.campRestHealPct).hp;
}

export function areaLabel(node: RunNode): string | null {
  return node.mission ? (U.area[node.mission.template] ?? null) : null;
}

export function isChoosing(run: RunState): boolean {
  return run.phase === 'map' || run.phase === 'briefing';
}

export function chosenNode(run: RunState): RunNode | undefined {
  return currentNode(run);
}

export interface ArchivedRun {
  endedAt: string | null;
  log: RunLogEntry[];
}

export interface HistoryLine {
  outcome: string;
  line: string;
  seed: string;
  date: string;
}

/** Recent runs for the menu, newest first. Date formatting is ISO date (yyyy-mm-dd) to stay locale-free. */
export function runHistory(archive: readonly ArchivedRun[]): HistoryLine[] {
  const layers = RUN_LAYOUT.length;
  return [...archive].reverse().map((a) => {
    const end = a.log.find((e) => e.type === 'end');
    const outcome = end?.type === 'end' ? end.outcome : 'lost';
    const depth = Math.max(0, ...a.log.map((e) => (e.type === 'node' ? e.layer + 1 : 0)));
    return {
      outcome: t.run.history.outcome[outcome] ?? outcome,
      line: t.run.history.line(t.run.history.outcome[outcome] ?? outcome, depth, layers),
      seed: end?.type === 'end' ? end.seed : '',
      date: a.endedAt ? a.endedAt.slice(0, 10) : '',
    };
  });
}

