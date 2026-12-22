import { type XpRowVM, xpRow } from './xpVM';
import { resourceList } from '../resourceText';
import { AWARDS, INSIGHTS, MAX_AWARDS, MAX_INSIGHTS } from '../../data/reportRules';
import { RUN } from '../../data/run';
import { t } from '../../i18n/en';
import { formatPct, formatTime } from '../format/time';
import { allHold, computeMetrics, type Metrics } from './metrics';
import type { MissionEndInput } from './missionInput';
import { buildRewards, type RewardsVM } from './rewardsVM';
import { buildTimeline, type TimelineVM } from './timelineVM';

const R = t.report;

export interface TileVM {
  id: 'time' | 'kills' | 'shots' | 'casualties' | 'explored' | 'containers' | 'loot';
  label: string;
  value: string;
  note?: string;
  noteTone?: 'default' | 'good' | 'bad';
}

export interface AwardVM {
  id: string;
  text: string;
  reason: string;
}

export interface SquadRowVM {
  id: number;
  callsign: string;
  role: string;
  alive: boolean;
  status: string;
  hpBefore: number;
  hpAfter: number;
  maxHp: number;
  hpDelta: number;
  kills: number;
  accuracy: string;
  rounds: number;
  damageTaken: number;
  /** Run mode (TASK 11d): XP gained and promotion; null in single missions or for the dead. */
  xp: XpRowVM | null;
}

export interface MissionEndVM {
  tone: 'success' | 'failed';
  title: string;
  summary: string;
  tiles: TileVM[];
  awards: AwardVM[];
  squad: SquadRowVM[];
  timeline: TimelineVM;
  insights: string[];
  rewards: RewardsVM | null;
  seed: number;
  metrics: Metrics;
}

export function buildMissionEnd(input: MissionEndInput): MissionEndVM {
  const m = computeMetrics(input);
  const failed = input.outcome === 'failed';
  return {
    tone: failed ? 'failed' : 'success',
    title: title(input),
    summary: summary(input, m),
    tiles: tiles(input, m),
    awards: AWARDS.filter((a) => allHold(m, a.when))
      .slice(0, MAX_AWARDS)
      .map((a) => ({ id: a.id, text: R.awards[a.id].text, reason: (R.awards[a.id].reason as (x: Metrics) => string)(m) })),
    squad: squadRows(input),
    timeline: buildTimeline(input),
    insights: INSIGHTS.filter((r) => allHold(m, r.when))
      .sort((a, b) => b.priority - a.priority)
      .slice(0, MAX_INSIGHTS)
      .map((r) => (R.insights[r.id] as (x: Metrics, f: (s: number) => string) => string)(m, formatTime)),
    rewards: input.run ? buildRewards(input.run.before, input.run.after) : null,
    seed: input.seed,
    metrics: m,
  };
}

function title(input: MissionEndInput): string {
  if (input.outcome === 'failed') return R.title.failed;
  if (input.outcome === 'cleared') return R.title.cleared;
  if (input.objective === 'hold') return R.title.held;
  if ((input.objective === 'retrieve' || input.objective === 'collect') && input.itemRecovered) return R.title.retrieved;
  return R.title.extracted;
}

function summary(input: MissionEndInput, m: Metrics): string {
  const time = formatTime(input.durationSeconds);
  const alive = m.squadSize - m.casualties;
  if (input.outcome === 'failed') return R.summary.failed(time, input.spareMagsLeft);
  if (input.outcome === 'cleared') return R.summary.cleared(alive, m.squadSize, time, m.shots);
  if (input.objective === 'hold') return R.summary.held(alive, m.squadSize, time);
  return alive === m.squadSize ? R.summary.allOut(alive, time, m.shots) : R.summary.someOut(alive, m.squadSize, time, m.shots);
}

function tiles(input: MissionEndInput, m: Metrics): TileVM[] {
  const silent = m.success === 1 && m.shots <= RUN.silentShotsThreshold;
  return [
    { id: 'time', label: R.tiles.time, value: formatTime(input.durationSeconds) },
    { id: 'kills', label: R.tiles.kills, value: String(m.kills), note: R.tiles.ofTotal(input.zombiesTotal) },
    {
      id: 'shots',
      label: R.tiles.shots,
      value: String(m.shots),
      note: silent ? R.tiles.silent : R.tiles.accuracy(formatPct(m.hits, m.shots)),
      noteTone: silent ? 'good' : 'default',
    },
    {
      id: 'casualties',
      label: R.tiles.casualties,
      value: R.tiles.casualtiesValue(m.casualties, m.squadSize),
      note: m.casualties > 0 ? R.tiles.lost(m.casualties) : R.tiles.none,
      noteTone: m.casualties > 0 ? 'bad' : 'good',
    },
    ...exploreTiles(input),
  ];
}

/** Explored %, containers and loot (TASK 8h). Left out for maps without buildings or containers. */
function exploreTiles(input: MissionEndInput): TileVM[] {
  const e = input.report.explore;
  if (!e || (e.buildingsTotal === 0 && e.containersTotal === 0)) return [];
  const failed = input.outcome === 'failed';
  const loot = resourceList(e.lootByResource);
  const items = Object.values(e.lootByResource).reduce((a, b) => a + (b ?? 0), 0);
  return [
    { id: 'explored', label: R.tiles.explored, value: `${e.exploredPct}%`, note: R.tiles.exploredNote(e.buildingsEntered, e.buildingsTotal) },
    { id: 'containers', label: R.tiles.containers, value: R.tiles.containersValue(e.containersSearched, e.containersTotal), note: R.tiles.containersNote(e.doorsOpened) },
    {
      id: 'loot',
      label: R.tiles.loot,
      value: String(items),
      note: items === 0 ? R.tiles.lootNone : failed ? `${loot}: ${R.tiles.lootNote(true)}` : loot,
      noteTone: failed ? 'bad' : 'default',
    },
  ];
}

function squadRows(input: MissionEndInput): SquadRowVM[] {
  return input.soldiers.map((s) => {
    const st = input.report.unitStats[s.id];
    const dead = st?.diedAt != null;
    const killer = st?.killedBy ? t.zombies[st.killedBy.type] : null;
    return {
      id: s.id,
      callsign: s.callsign,
      role: t.roles[s.role].name,
      alive: !dead,
      status: dead ? `${R.squad.kia(formatTime(st.diedAt ?? 0))}${killer ? `, ${R.squad.killedBy(killer.toLowerCase())}` : ''}` : R.squad.alive,
      hpBefore: st?.hpAtStart ?? 0,
      hpAfter: st?.hpAtEnd ?? 0,
      maxHp: st?.maxHp ?? 0,
      hpDelta: (st?.hpAtEnd ?? 0) - (st?.hpAtStart ?? 0),
      kills: st?.kills ?? 0,
      accuracy: formatPct(st?.hits ?? 0, st?.shots ?? 0),
      rounds: st?.roundsSpent ?? 0,
      damageTaken: st?.damageTaken ?? 0,
      xp: xpRow(input.run?.after.lastResult?.xp?.find((a) => a.soldierId === s.id)),
    };
  });
}

/** Plain text of verdict, tiles, awards and squad lines (for pasting into notes or chat). */
export function summaryText(vm: MissionEndVM): string {
  const lines = [vm.title.toUpperCase(), vm.summary, ''];
  for (const tile of vm.tiles) lines.push(`${tile.label}: ${tile.value}${tile.note ? ` (${tile.note})` : ''}`);
  if (vm.awards.length) lines.push('', ...vm.awards.map((a) => `* ${a.text}: ${a.reason}`));
  lines.push('', `${R.squad.title}:`);
  for (const s of vm.squad) {
    lines.push(`- ${s.callsign} (${s.role}): ${s.status}; HP ${s.hpBefore}->${s.hpAfter}; ${s.kills} kills; accuracy ${s.accuracy}; ${s.rounds} rounds${s.xp ? `; ${s.xp.total}` : ''}${s.xp?.promotion ? `; ${s.xp.promotion}` : ''}`);
  }
  if (vm.insights.length) lines.push('', ...vm.insights.map((i) => `> ${i}`));
  lines.push('', R.seed(vm.seed));
  return lines.join('\n');
}
