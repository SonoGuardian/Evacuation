import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { playRun, type RunReport, type Style } from './runBot';

/**
 * Automated playtest: `npm run playtest`. Plays full runs with a scripted bot and prints the
 * protocol table from the README ("Playtesting the run"). Not part of `npm test`.
 * Set PLAYTEST_RUNS to change the number of runs (default 12).
 */
const RUNS = Number(process.env.PLAYTEST_RUNS ?? 12);
const STYLES: Style[] = ['safe', 'greedy', 'supply'];
const pct = (v: number | null) => (v === null ? '-' : `${Math.round(v * 100)}%`);

it('plays bot runs and prints the playtest table', { timeout: 30 * 60_000 }, () => {
  const reports: RunReport[] = [];
  for (let i = 0; i < RUNS; i++) reports.push(playRun(`bot-${i + 1}`, STYLES[i % STYLES.length]));

  const rows = reports.map((r) =>
    [r.seed, r.style, r.outcome, `layer ${r.endedAtLayer}`, r.missionsCleared, r.fallen, pct(r.ammoAtFinalStart), pct(r.ammoEnd), pct(r.hpEnd), r.minutes.toFixed(1)].join(' | '),
  );
  const missions = reports.flatMap((r) => r.run.log.filter((e) => e.type === 'mission'));
  const silent = missions.filter((e) => e.type === 'mission' && e.silent).length;
  const durations = missions.map((e) => (e.type === 'mission' ? e.durationSeconds : 0));
  const won = reports.filter((r) => r.outcome === 'won');
  const kinds = new Map<string, number>();
  for (const r of reports) for (const e of r.run.log) if (e.type === 'node') kinds.set(`${e.kind}${e.reward ? ':' + e.reward.kind : ''}`, (kinds.get(`${e.kind}${e.reward ? ':' + e.reward.kind : ''}`) ?? 0) + 1);
  const finals = reports.filter((r) => r.ammoAtFinalStart !== null).map((r) => r.ammoAtFinalStart as number);
  const medkitsLeft = won.map((r) => r.run.reserve.medkits);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

  const out = [
    'seed | bot style | outcome | ended at | missions cleared | fallen | ammo at final start | ammo end | HP end | mission minutes',
    ...rows,
    '',
    `Win rate: ${won.length}/${reports.length} (${pct(won.length / reports.length)})`,
    `Ammo at start of final: avg ${pct(avg(finals))}, min ${pct(finals.length ? Math.min(...finals) : null)}, max ${pct(finals.length ? Math.max(...finals) : null)} (${finals.length} runs reached it)`,
    `Fallen per won run: avg ${avg(won.map((r) => r.fallen)).toFixed(1)}, values ${won.map((r) => r.fallen).join(',')}`,
    `Silent bonus: ${silent}/${missions.length} missions (${pct(missions.length ? silent / missions.length : 0)})`,
    `Medkits left at end of won runs: ${medkitsLeft.join(',')}`,
    `Mission length: avg ${(avg(durations) / 60).toFixed(1)} min, min ${(Math.min(...durations) / 60).toFixed(1)}, max ${(Math.max(...durations) / 60).toFixed(1)}`,
    `Node picks: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}`,
  ].join('\n');
  console.log(out);
  writeFileSync('playtest-report.txt', out + '\n');
});
