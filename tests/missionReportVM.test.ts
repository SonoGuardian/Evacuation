import { createExploreReport } from '../src/sim/reportExplore';
import { describe, expect, it } from 'vitest';
import { AWARDS, INSIGHTS, METRIC_IDS } from '../src/data/reportRules';
import { t } from '../src/i18n/en';
import { MISSION_FIXTURES } from '../src/ui/dev/missionFixtures';
import { computeMetrics, holds } from '../src/ui/viewmodels/metrics';
import { buildMissionEnd, summaryText } from '../src/ui/viewmodels/missionReport';
import type { MissionEndInput } from '../src/ui/viewmodels/missionInput';

const vm = (name: keyof typeof MISSION_FIXTURES) => buildMissionEnd(MISSION_FIXTURES[name]());

describe('mission end view-model: verdict', () => {
  it('success with a loss', () => {
    const v = vm('success');
    expect(v.tone).toBe('success');
    expect(v.title).toBe('Objective items recovered');
    expect(v.summary).toMatch(/^3 of 4 soldiers extracted in 3:42, \d+ shots fired\.$/);
  });
  it('silent success says no shots and earns Silent + No casualties', () => {
    const v = vm('success-silent');
    expect(v.summary).toBe('All 4 soldiers extracted in 2:48, no shots fired.');
    expect(v.awards.map((a) => a.id)).toEqual(['silent', 'noCasualties']);
    expect(v.tiles.find((x) => x.id === 'shots')?.note).toBe('silent');
    expect(v.insights).toContain(t.report.insights.quietRoute());
  });
  it('failed mission explains the end and leads insights with causes', () => {
    const v = vm('failed');
    expect(v.tone).toBe('failed');
    expect(v.title).toBe('Squad lost');
    expect(v.summary).toBe('Last soldier fell at 2:41, 0 spare magazines left.');
    expect(v.insights[0]).toMatch(/out of ammo for the last 0:4\d/);
    expect(v.timeline.firstCasualty).toBe(96);
    expect(v.timeline.ammoOut).toBe(118);
    expect(v.awards).toEqual([]);
  });
  it('clear mission uses the area wording', () => {
    expect(vm('success-noloss').summary).toMatch(/^Area cleared in 2:11 with all 4 soldiers/);
  });
});

describe('awards and insights', () => {
  it('precise needs 15+ shots at 70%+, checked at the thresholds', () => {
    const m = computeMetrics(MISSION_FIXTURES['success-noloss']());
    const precise = AWARDS.find((a) => a.id === 'precise')!;
    expect(precise.when.every((c) => holds({ ...m, shots: 15, accuracyPct: 70 }, c))).toBe(true);
    expect(precise.when.every((c) => holds({ ...m, shots: 14, accuracyPct: 90 }, c))).toBe(false);
    expect(precise.when.every((c) => holds({ ...m, shots: 40, accuracyPct: 69 }, c))).toBe(false);
  });
  it('against the odds: a survivor at 10% HP or less', () => {
    expect(vm('one-soldier').awards.map((a) => a.id)).toContain('againstOdds');
  });
  it('shows at most 3 insights, highest priority first', () => {
    const v = vm('failed');
    expect(v.insights.length).toBeLessThanOrEqual(3);
    expect(v.insights[1]).toBe('The first soldier fell at 1:36.');
  });
  it('rules reference existing metrics, ids are unique and have text', () => {
    for (const rules of [AWARDS, INSIGHTS]) {
      const ids = rules.map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const r of rules) {
        for (const c of r.when) {
          expect(METRIC_IDS).toContain(c.metric);
          if (typeof c.value === 'string') expect(METRIC_IDS).toContain(c.value);
        }
      }
    }
    for (const a of AWARDS) expect(t.report.awards[a.id]).toBeDefined();
    for (const i of INSIGHTS) expect(t.report.insights[i.id]).toBeDefined();
  });
});

describe('empty and edge states', () => {
  it('no shots: accuracy is "-" not NaN', () => {
    const v = vm('success-silent');
    expect(v.squad.every((s) => s.accuracy === '-')).toBe(true);
    expect(JSON.stringify(v)).not.toContain('NaN');
  });
  it('fallen soldiers carry KIA time and killer', () => {
    const fallen = vm('success').squad.find((s) => !s.alive)!;
    expect(fallen.status).toBe('KIA at 2:21, killed by a runner');
    expect(fallen.hpAfter).toBe(0);
  });
  it('an empty report still builds', () => {
    const input: MissionEndInput = {
      ...MISSION_FIXTURES.short(),
      report: { unitStats: {}, history: [], trace: [], timeline: [], killLog: [], startRounds: 0, startHp: 0, explore: createExploreReport(0, 0) },
      soldiers: [],
    };
    const v = buildMissionEnd(input);
    expect(v.squad).toEqual([]);
    expect(v.timeline.markers).toEqual([]);
    expect(JSON.stringify(v)).not.toContain('NaN');
  });
  it('plain-text summary has verdict, tiles and squad lines', () => {
    const text = summaryText(vm('success'));
    expect(text.split('\n')[0]).toBe('OBJECTIVE ITEMS RECOVERED');
    expect(text).toContain('Casualties: 1 of 4 (-1 soldier)');
    expect(text).toContain('- Patch (Medic): KIA at 2:21, killed by a runner');
    expect(text).toContain('Map seed 11');
  });
  it('run mode shows the reserve before and after', () => {
    const r = vm('success-silent').rewards!;
    expect(r.reward).not.toBeNull();
    expect(r.bonuses.some((b) => b.startsWith('Silent bonus'))).toBe(true);
    expect(r.rows.length).toBeGreaterThan(1);
  });
});
