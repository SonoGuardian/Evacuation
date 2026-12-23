import { describe, expect, it } from 'vitest';
import { RUN, RUN_LAYOUT } from '../src/data/run';
import { applyRunAction, createRun } from '../src/sim/run/reducer';
import { applyReward, cacheOptions, earnedReward, splitAmmo } from '../src/sim/run/rewards';
import { makeSurvivor, startingRoster } from '../src/sim/run/roster';
import { generateRunMap, missionConfigFor, tierConfig } from '../src/sim/run/runMap';
import { deriveSeed } from '../src/sim/run/seed';
import type { MissionResult, RunNode } from '../src/sim/run/types';

const result = (shots: number, outcome: 'success' | 'failed' = 'success'): MissionResult => ({
  outcome,
  durationSeconds: 100,
  stats: { shots, hits: 0, kills: 0, damageTaken: 0, roundsSpent: shots },
  survivors: [],
  itemRecovered: false,
  medkitsLeft: null,
});

const node = (objective: 'reach' | 'retrieve', kind: 'ammo' | 'medkits' = 'ammo', amount = 3): RunNode => ({
  id: 'n',
  kind: 'mission',
  tier: 2,
  risk: 2,
  reward: { kind, amount },
  mission: { template: 'block', objective, zombieBand: [7, 9], runners: 1, seed: 1 },
});

describe('run map', () => {
  it('derives seeds deterministically and spreads them', () => {
    expect(deriveSeed('a', 1, 2)).toBe(deriveSeed('a', 1, 2));
    expect(deriveSeed('a', 1, 2)).not.toBe(deriveSeed('a', 2, 1));
  });

  it('is deterministic per seed and follows RUN_LAYOUT', () => {
    for (const seed of ['1', '2', 'abc', 'run-42']) {
      const map = generateRunMap(seed);
      expect(map).toEqual(generateRunMap(seed));
      expect(map.map((l) => l.map((n) => n.kind))).toEqual(RUN_LAYOUT.map((l) => [...l.nodes]));
      for (const layer of map) {
        const kinds = layer.filter((n) => n.reward).map((n) => n.reward!.kind);
        expect(new Set(kinds).size).toBe(kinds.length); // distinct reward kinds per layer
        for (const n of layer) {
          if (n.kind === 'mission') {
            expect(n.risk).toBeGreaterThanOrEqual(1);
            expect(n.risk).toBeLessThanOrEqual(4);
            const cfg = missionConfigFor(n.mission!);
            const total = cfg.zombies.reduce((a, g) => a + g.count[0], 0);
            expect(total).toBe(n.mission!.zombieBand[0]);
          }
        }
      }
      expect(map[0][0].mission?.objective).toBe('reach');
      expect(map.at(-1)?.[0].mission?.objective).toBe('hold');
    }
  });
});

describe('rewards', () => {
  it('pays the advertised amount, +1 for retrieve, x1.5 (rounded up) when silent', () => {
    expect(earnedReward(node('reach'), result(10))).toEqual({ kind: 'ammo', amount: 3 });
    expect(earnedReward(node('retrieve'), result(10))).toEqual({ kind: 'ammo', amount: 4 });
    expect(earnedReward(node('reach'), result(RUN.silentShotsThreshold))).toEqual({ kind: 'ammo', amount: 5 });
    expect(earnedReward(node('retrieve'), result(0))).toEqual({ kind: 'ammo', amount: 6 });
    expect(earnedReward(node('reach'), result(0, 'failed'))).toBeNull();
  });

  it('splits ammo across weapon classes by roster composition', () => {
    expect(splitAmmo(startingRoster(), 6)).toEqual({ rifle: 4, dmr: 1, pdw: 1 });
  });

  it('survivors join up to the roster cap, extra ones become medkits', () => {
    let run = createRun('s');
    run = applyReward(run, { kind: 'survivor', amount: 3 }, 'x');
    expect(run.roster).toHaveLength(RUN.maxRoster);
    expect(run.pack.resources.medkit).toBe(RUN.startMedkits + RUN.survivorFallbackMedkits);
    const s = run.roster[4];
    expect(s.hp).toBe(Math.round(s.maxHp * RUN.survivorHpPct));
    expect(s.ammo).toEqual({ loaded: 0, spare: 0 });
    expect(makeSurvivor(createRun('s'), 'x', 0)).toEqual(makeSurvivor(createRun('s'), 'x', 0));
  });

  it('cache offers a survivor only while the roster has room', () => {
    const run = createRun('c');
    expect(cacheOptions(run, 2).map((o) => o.kind)).toEqual(['ammo', 'medkits', 'item', 'survivor']);
    const full = applyReward(run, { kind: 'survivor', amount: 2 }, 'y');
    expect(cacheOptions(full, 2).map((o) => o.kind)).toEqual(['ammo', 'medkits', 'item']);
  });

  it('cache pick pays the bundle and moves on', () => {
    let run = createRun('cache');
    run = { ...run, position: { layer: 1, nodeId: null } };
    const cacheId = run.map[1].find((n) => n.kind === 'cache')!.id;
    run = applyRunAction(run, { type: 'ChooseNode', nodeId: cacheId });
    expect(run.phase).toBe('cache');
    run = applyRunAction(run, { type: 'CachePick', option: 'medkits' });
    expect(run.pack.resources.medkit).toBe(RUN.startMedkits + tierConfig(2).reward.medkits);
    expect(run.position).toEqual({ layer: 2, nodeId: null });
    expect(run.log.at(-1)).toEqual({ type: 'cache', picked: 'medkits' });
  });
});
