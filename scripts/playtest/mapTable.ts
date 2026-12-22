import { DISTRICT_MISSION, FIRST_MISSION, type MissionConfig } from '../../src/data/missions';
import { type BotStyle, type MissionMetrics, playBot } from './missionBots';

/** One row of the TASK 8 playtest protocol table per (mission, bot style). */
export interface MapRow {
  mission: string;
  style: BotStyle;
  runs: MissionMetrics[];
}

export function playMaps(seeds: number, missions: readonly MissionConfig[] = [FIRST_MISSION, DISTRICT_MISSION]): MapRow[] {
  const rows: MapRow[] = [];
  for (const m of missions) {
    for (const style of ['explore', 'rush'] as const) {
      const runs: MissionMetrics[] = [];
      for (let s = 1; s <= seeds; s++) runs.push(playBot(s, m, style));
      rows.push({ mission: m.id, style, runs });
    }
  }
  return rows;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Markdown table of the protocol metrics, one column per (mission, style). */
export function mapTable(rows: readonly MapRow[]): string {
  const head = `| Metric | ${rows.map((r) => `${r.mission} ${r.style}`).join(' | ')} |`;
  const sep = `|---|${rows.map(() => '---').join('|')}|`;
  const line = (name: string, f: (r: MapRow) => string) => `| ${name} | ${rows.map(f).join(' | ')} |`;
  const won = (r: MapRow) => r.runs.filter((x) => x.success);
  return [
    head,
    sep,
    line('Missions won', (r) => `${won(r).length}/${r.runs.length}`),
    line('Median mission time', (r) => `${median(r.runs.map((x) => x.minutes)).toFixed(1)} min`),
    line('Median explored % at the end', (r) => `${median(r.runs.map((x) => x.exploredPct))}%`),
    line('Median buildings entered', (r) => `${median(r.runs.map((x) => x.buildingsPct))}%`),
    line('Items found (avg)', (r) => avg(r.runs.map((x) => x.found)).toFixed(1)),
    line('Median income share from containers', (r) => pct(median(won(r).map((x) => x.lootShare)))),
    line('Deaths per mission', (r) => avg(r.runs.map((x) => x.deaths)).toFixed(2)),
    line('Missions losing >= 1 soldier', (r) => pct(r.runs.filter((x) => x.deaths > 0).length / r.runs.length)),
    line('Rounds fired (avg)', (r) => String(Math.round(avg(r.runs.map((x) => x.rounds))))),
    line('Silent missions (<= 2 shots)', (r) => pct(r.runs.filter((x) => x.silent).length / r.runs.length)),
    line('Reinforcement groups (median)', (r) => String(median(r.runs.map((x) => x.reinforcementGroups)))),
  ].join('\n');
}
