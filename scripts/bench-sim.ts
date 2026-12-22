import { it } from 'vitest';
import { DISTRICT_MISSION, type MissionConfig } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { SIM_CONFIG } from '../src/data/sim';
import { moveTo, setFireMode } from '../src/sim/commands';
import { SimController } from '../src/sim/controller';
import { isAlive } from '../src/sim/unit';
import { createWorld } from '../src/sim/world';

/**
 * Sim benchmark (TASK 8f): `npm run bench`. Not part of CI. A 72x48 district with 40 zombies, the
 * squad walking loud (free fire) to the far side and back, for 5 simulated minutes. Prints the
 * average and worst tick time. Guardrail: average must stay under 4 ms/tick.
 */
const MINUTES = 5;
const BENCH_MISSION: MissionConfig = {
  ...DISTRICT_MISSION,
  zombies: [
    { type: 'walker', count: [32, 32] },
    { type: 'runner', count: [8, 8] },
  ],
};

it('benchmarks the sim', { timeout: 10 * 60_000 }, () => {
  const lines: string[] = [];
  for (const seed of [1, 2, 3]) {
    const ctl = new SimController(createWorld(seed, BENCH_MISSION, STARTING_SQUAD), SIM_CONFIG);
    const w = ctl.world;
    // Endless: the bench must not stop when everyone is dead, so soldiers are re-healed.
    const ids = w.units.map((u) => u.id);
    ctl.issue(setFireMode(ids, 'free'));
    const far = { x: w.map.width - 3, y: Math.floor(w.map.height / 2) };
    const home = w.map.spawn;
    const ticks = MINUTES * 60 * SIM_CONFIG.ticksPerSecond;
    const times: number[] = [];
    for (let t = 0; t < ticks; t++) {
      if (t % (60 * SIM_CONFIG.ticksPerSecond) === 0) ctl.issue(moveTo(ids, (t / (60 * SIM_CONFIG.ticksPerSecond)) % 2 === 0 ? far : home));
      for (const u of w.units) if (u.hp < 30) u.hp = u.maxHp; // keep the squad alive
      for (const u of w.units) if (u.spareMags < 2) u.spareMags = 3;
      w.outcome = null;
      const t0 = performance.now();
      ctl.tick();
      times.push(performance.now() - t0);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const sorted = [...times].sort((a, b) => a - b);
    const p99 = sorted[Math.floor(sorted.length * 0.99)];
    lines.push(
      `seed ${seed}: ${w.zombies.length} zombies (${w.zombies.filter(isAlive).length} alive at end), ` +
        `avg ${avg.toFixed(3)} ms/tick, p99 ${p99.toFixed(2)} ms, max ${sorted[sorted.length - 1].toFixed(2)} ms`,
    );
  }
  console.log(['Sim benchmark: 72x48, 40 zombies, 5 simulated minutes', ...lines].join('\n'));
});
