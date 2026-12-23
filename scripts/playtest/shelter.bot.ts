import { it } from 'vitest';
import { createBase } from '../../src/sim/base/base';
import type { BaseState } from '../../src/sim/base/types';
import { type ExpeditionReport, anyUpgradeAffordable, improveBase, playExpedition } from './shelterRun';

/**
 * Shelter campaign playtest (TASK 13h): `npm run playtest -- shelter`. Plays CAMPAIGNS shelters of
 * RUNS_EACH expeditions with the looting bot and prints the 13h metrics table.
 */
const CAMPAIGNS = Number(process.env.SHELTER_CAMPAIGNS ?? 3);
const RUNS_EACH = Number(process.env.SHELTER_RUNS ?? 5);
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const pct = (v: number) => `${Math.round(v * 100)}%`;

it('plays shelter campaigns and prints the 13h table', { timeout: 60 * 60_000 }, () => {
  const reports: ExpeditionReport[] = [];
  const firstUpgrade: boolean[] = [];
  const slotsAfter: number[] = [];
  for (let c = 0; c < CAMPAIGNS; c++) {
    let base: BaseState = createBase(`bot-shelter-${c + 1}`);
    for (let r = 0; r < RUNS_EACH; r++) {
      const out = playExpedition(base, `bot-shelter-${c + 1}-run-${r + 1}`);
      reports.push(out.report);
      base = out.base;
      if (r === 0) firstUpgrade.push(anyUpgradeAffordable(base));
      base = improveBase(base);
      console.log(`campaign ${c + 1} run ${r + 1}: ${out.report.outcome}, missions ${out.report.missions.length}, banked ${JSON.stringify(out.report.banked)}, slots ${base.slots}, EP ${base.expansionPoints}, modules ${base.modules.map((m) => `${m.id}${m.level}`).join(' ')}`);
    }
    slotsAfter.push(base.slots);
  }
  const ms = reports.flatMap((r) => r.missions).filter((m) => m.mapKind !== 'final' && m.result.outcome === 'success');
  const used = (kind: string) => median(ms.filter((m) => m.mapKind === kind && m.freeAtStartKg > 0).map((m) => Math.min(1, m.haulAtEndKg / m.freeAtStartKg)));
  const district = ms.filter((m) => m.mapKind === 'district');
  const refusals = district.length ? district.filter((m) => (m.result.load?.lootRefusedKg ?? 0) > 0).length / district.length : 0;
  const all = reports.flatMap((r) => r.missions);
  const heavy = all.length ? all.reduce((a, m) => a + (m.result.load ? m.result.load.encumbrance.heavy + m.result.load.encumbrance.overloaded : 0), 0) / all.length : 0;
  const won = reports.filter((r) => r.outcome === 'won');
  const bankedAvg = (id: string) => (won.length ? Math.round(won.reduce((a, r) => a + (r.banked[id] ?? 0), 0) / won.length) : 0);
  const avg = (rs: ExpeditionReport[], id: string) => (rs.length ? Math.round(rs.reduce((a, r) => a + (r.overflow[id] ?? 0), 0) / rs.length) : 0);
  const rows = [
    ['Free haul used at extraction (district, median)', pct(used('district')), '70-100%'],
    ['Free haul used at extraction (block, median)', pct(used('block')), '40-70%'],
    ['District missions with a "too heavy" refusal', pct(refusals), '40-70%'],
    ['Time spent Heavy or worse', pct(heavy), '< 25%'],
    ['Brought home per won run (banked + overflow): scrap / parts / rations / intel', `${bankedAvg('scrap')} / ${bankedAvg('parts')} / ${bankedAvg('rations')} / ${bankedAvg('intel')}`, '25-40 / 8-14 / 8-12 / 3-6'],
    ['First upgrade affordable after the first run', pct(firstUpgrade.filter(Boolean).length / Math.max(1, firstUpgrade.length)), '60-80%'],
    ['Spare mags brought vs stock', pct(median(reports.map((r) => r.magsBroughtShare))), '60-90%'],
    ['Runs retreated', pct(reports.filter((r) => r.outcome === 'retreated').length / reports.length), '10-30%'],
    ['Slots after 5 runs (median)', String(median(slotsAfter)), '4-5'],
    ['Rations shortages', pct(reports.filter((r) => r.rationsShort).length / reports.length), '< 25%'],
    ['Overflow lost per won run: scrap / parts / rations / intel', `${avg(won, 'scrap')} / ${avg(won, 'parts')} / ${avg(won, 'rations')} / ${avg(won, 'intel')}`, ''],
    ['Looting missions per won run', (won.reduce((a, r) => a + r.missions.filter((m) => m.mapKind !== 'final').length, 0) / Math.max(1, won.length)).toFixed(1), ''],
    ['Runs won / retreated / lost', `${won.length} / ${reports.filter((r) => r.outcome === 'retreated').length} / ${reports.filter((r) => r.outcome === 'lost').length}`, ''],
  ];
  for (const kind of ['block', 'district']) {
    const k = ms.filter((m) => m.mapKind === kind);
    console.log(`${kind}: ${k.length} missions, containers ${median(k.map((m) => m.containers))}, searched ${median(k.map((m) => m.searched))}, kg on map ${median(k.map((m) => Math.round(m.materialKgOnMap)))}, free ${median(k.map((m) => Math.round(m.freeAtStartKg)))}, hauled ${median(k.map((m) => Math.round(m.haulAtEndKg)))}, time ${median(k.map((m) => Math.round(m.seconds)))} s`);
  }
  console.log(`\n| Metric | Bot (${reports.length} runs) | Target |\n|---|---|---|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}`);
});
