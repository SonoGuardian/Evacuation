import { describe, expect, it } from 'vitest';
import { MEDKIT } from '../src/data/medkit';
import { FIRST_MISSION } from '../src/data/missions';
import { moveTo, useMedkit } from '../src/sim/commands';
import { snapshot } from '../src/sim/world';
import { makeController, makeSoldier, makeZombie, runTicks, testController, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const TPS = 20;
const CHANNEL = MEDKIT.channelSeconds * TPS;
const OPEN = ['..........', '..........', '..........'];

function setup(medkits: number | null = 2, patientAt = c(1, 1)) {
  const world = testWorld(OPEN, [
    makeSoldier(1, c(0, 1), { roleId: 'medic', fireMode: 'hold' }),
    makeSoldier(2, patientAt, { hp: 20, fireMode: 'hold' }),
  ], []);
  world.medkits = medkits;
  return { world, ctl: testController(world) };
}

describe('field medkit', () => {
  it('heals 40% of max HP after the channel time and uses one medkit', () => {
    const { world, ctl } = setup();
    ctl.issue(useMedkit(1, 2));
    runTicks(ctl, 1 + CHANNEL - 1);
    expect(world.units[1].hp).toBe(20);
    runTicks(ctl, 2);
    expect(world.units[1].hp).toBe(20 + Math.round(100 * MEDKIT.healPct));
    expect(world.medkits).toBe(1);
    expect(world.events.at(-1)?.type).toBe('Healed');
  });

  it('walks to a patient who is out of reach first', () => {
    const { world, ctl } = setup(2, c(6, 1));
    ctl.issue(useMedkit(1, 2));
    runTicks(ctl, 200);
    expect(world.units[1].hp).toBeGreaterThan(20);
    expect(Math.abs(world.units[0].pos.x - world.units[1].pos.x)).toBeLessThanOrEqual(MEDKIT.range);
  });

  it('is interrupted (no medkit used) when the medic moves', () => {
    const { world, ctl } = setup();
    ctl.issue(useMedkit(1, 2));
    runTicks(ctl, CHANNEL / 2);
    ctl.issue(moveTo([1], { x: 0, y: 0 }));
    runTicks(ctl, CHANNEL * 2);
    expect([world.units[1].hp, world.medkits, world.units[0].heal]).toEqual([20, 2, null]);
  });

  it('is interrupted when the medic is hit', () => {
    const { world, ctl } = setup();
    world.zombies.push(makeZombie(5, c(0, 0), { spotted: true, targetId: 1 }));
    ctl.issue(useMedkit(1, 2));
    runTicks(ctl, CHANNEL + 5);
    expect(world.units[1].hp).toBe(20);
    expect(world.medkits).toBe(2);
  });

  it('is interrupted when the patient dies', () => {
    const { world, ctl } = setup();
    ctl.issue(useMedkit(1, 2));
    runTicks(ctl, 5);
    world.units[1].hp = 0;
    world.units[1].diedAt = world.tick;
    runTicks(ctl, CHANNEL);
    expect([world.medkits, world.units[0].heal]).toEqual([2, null]);
  });

  it('does nothing without medkits, but is unlimited when medkits is null', () => {
    const none = setup(0);
    none.ctl.issue(useMedkit(1, 2));
    runTicks(none.ctl, CHANNEL + 5);
    expect(none.world.units[1].hp).toBe(20);
    const unlimited = setup(null);
    unlimited.ctl.issue(useMedkit(1, 2));
    runTicks(unlimited.ctl, CHANNEL + 5);
    expect(unlimited.world.units[1].hp).toBeGreaterThan(20);
    expect(unlimited.world.medkits).toBeNull();
  });

  it('only medics can use medkits', () => {
    const { world, ctl } = setup();
    ctl.issue(useMedkit(2, 1));
    runTicks(ctl, 2);
    expect(world.units[1].heal).toBeNull();
  });

  it('is deterministic', () => {
    const run = () => {
      const ctl = makeController(4, FIRST_MISSION);
      ctl.world.units[0].hp = 30;
      ctl.issue(useMedkit(4, 1));
      runTicks(ctl, 300);
      return snapshot(ctl.world);
    };
    expect(run()).toBe(run());
  });
});
