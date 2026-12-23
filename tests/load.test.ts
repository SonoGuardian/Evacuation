import { describe, expect, it } from 'vitest';
import { FIRST_MISSION } from '../src/data/missions';
import { STARTING_SQUAD } from '../src/data/soldiers';
import { createRun } from '../src/sim/run/reducer';
import { encumbranceFactors, loadLevel, squadEncumbrance } from '../src/sim/encumbrance';
import { SIM_CONFIG } from '../src/data/sim';
import { applyDropLoot, stepLoad, takeContents } from '../src/sim/haul';
import { capacityTotal, haulCapacity, loadFraction, loadTotal } from '../src/sim/load';
import { stepSoldierMovement } from '../src/sim/soldierMove';
import { type World, createWorld, snapshot } from '../src/sim/world';
import { SimController } from '../src/sim/controller';
import type { Container } from '../src/sim/containers';
import { makeSoldier, testWorld } from './helpers';

function shelterWorld(seed = 5): World {
  const run = createRun(String(seed));
  return createWorld(seed, FIRST_MISSION, STARTING_SQUAD, { roster: run.roster, medkits: run.pack.resources.medkit, shelter: true, packKg: 0 });
}

function box(world: World, contents: Container['contents'], kind: Container['kind'] = 'crate'): Container {
  const u = world.units[0];
  const c: Container = { id: world.containers.length, x: Math.floor(u.pos.x), y: Math.floor(u.pos.y), kind, table: 'house', buildingId: -1, state: 'closed', contents, intel: false, item: null };
  world.containers.push(c);
  return c;
}

describe('carry weight (TASK 13c)', () => {
  it('default loadout: load 45-65% and 30-55 kg free for loot', () => {
    const w = shelterWorld();
    expect(loadFraction(w)).toBeGreaterThanOrEqual(0.45);
    expect(loadFraction(w)).toBeLessThanOrEqual(0.65);
    expect(haulCapacity(w)).toBeGreaterThanOrEqual(30);
    expect(haulCapacity(w)).toBeLessThanOrEqual(55);
  });

  it('encumbrance curve and levels', () => {
    expect(encumbranceFactors(0.3)).toEqual({ speed: 1, noise: 1 });
    expect(encumbranceFactors(0.6)).toEqual({ speed: 1, noise: 1 });
    expect(encumbranceFactors(0.85).speed).toBeCloseTo(0.92);
    expect(encumbranceFactors(0.85).noise).toBeCloseTo(1.15);
    expect(encumbranceFactors(1).speed).toBeCloseTo(0.82);
    expect(encumbranceFactors(0.725).speed).toBeCloseTo(0.96);
    expect(['light', 'normal', 'heavy', 'overloaded'].map((_, i) => loadLevel([0.5, 0.7, 0.95, 1.1][i]))).toEqual(['light', 'normal', 'heavy', 'overloaded']);
  });

  it('takes what fits and leaves the rest (partial), then the rest after dropping', () => {
    const w = shelterWorld();
    const free = haulCapacity(w);
    const c = box(w, { scrap: 30 }); // 60 kg
    takeContents(w, w.units[0], c);
    expect(c.state).toBe('partial');
    expect(w.stash.scrap).toBe(Math.floor(free / 2));
    expect(c.contents.scrap).toBe(30 - w.stash.scrap);
    expect(w.events.some((e) => e.type === 'TooHeavy')).toBe(true);
    expect(loadTotal(w)).toBeLessThanOrEqual(capacityTotal(w) + 1e-9);
    applyDropLoot(w, { type: 'DropLoot', unitIds: [w.units[0].id], resourceId: 'scrap', amount: 30 });
    expect(w.stash.scrap).toBe(0);
    const pile = w.containers.find((o) => o.kind === 'pile');
    expect(pile).toBeDefined();
    const rest = c.contents.scrap ?? 0;
    takeContents(w, w.units[0], c);
    expect(c.state).toBe('searched'); // the rest fits once the first load is dropped
    expect(w.stash.scrap).toBe(rest);
  });

  it('drop and pick up again keeps totals; picking up a pile is not counted as found', () => {
    const w = shelterWorld();
    w.stash.rations = 5;
    applyDropLoot(w, { type: 'DropLoot', unitIds: [w.units[1].id], resourceId: 'rations', amount: 3 });
    expect(w.stash.rations).toBe(2);
    const pile = w.containers.find((o) => o.kind === 'pile')!;
    expect(pile.contents.rations).toBe(3);
    takeContents(w, w.units[0], pile);
    expect(w.stash.rations).toBe(5);
    expect(pile.state).toBe('searched');
    expect(w.found.rations).toBe(0);
  });

  it('a fallen soldier leaves a cache; excess haul is dropped heaviest first', () => {
    const w = shelterWorld();
    w.stash.scrap = Math.floor(haulCapacity(w) / 2); // nearly full
    w.stash.intel = 1;
    const dead = w.units[0];
    const spare = dead.spareMags;
    dead.hp = 0;
    dead.diedAt = w.tick;
    stepLoad(w);
    const cache = w.containers.find((o) => o.kind === 'cache')!;
    expect(cache.contents['ammo.rifle']).toBe(spare);
    expect(dead.spareMags).toBe(0);
    const pile = w.containers.find((o) => o.kind === 'pile')!;
    expect(pile.contents.scrap).toBeGreaterThan(0);
    expect(pile.contents.intel ?? 0).toBe(0); // the lightest stays
    expect(loadTotal(w)).toBeLessThanOrEqual(capacityTotal(w) + 1e-9);
  });

  it('applies speed and noise factors when loaded, none at 60% or below', () => {
    const map = ['.........................'];
    const mk = () => makeSoldier(1, { x: 0.5, y: 0.5 }, { path: [{ x: 20, y: 0 }], moveTarget: { x: 20, y: 0 } });
    const light = testWorld(map, [mk()]);
    light.carryWeight = true;
    const heavy = testWorld(map, [mk()]);
    heavy.carryWeight = true;
    heavy.packKg = heavy.units[0].carry.capacityKg * 0.98 - loadTotal(heavy); // ~98% load
    const off = testWorld(map, [mk()]);
    for (const w of [light, heavy, off]) stepSoldierMovement(w, w.units[0], 1);
    expect(light.units[0].pos.x).toBeCloseTo(off.units[0].pos.x);
    expect(heavy.units[0].pos.x).toBeLessThan(off.units[0].pos.x);
    expect(squadEncumbrance(heavy).noise).toBeGreaterThan(1.3);
    expect(squadEncumbrance(light)).toEqual({ speed: 1, noise: 1 });
    expect(squadEncumbrance(off)).toEqual({ speed: 1, noise: 1 });
  });

  it('weight stays off outside shelter runs and the sim stays deterministic with it', () => {
    const run = createRun('9');
    const plain = createWorld(9, FIRST_MISSION, STARTING_SQUAD, { roster: run.roster, medkits: 2 });
    expect(plain.carryWeight).toBe(false);
    const a = new SimController(shelterWorld(9), SIM_CONFIG);
    const b = new SimController(shelterWorld(9), SIM_CONFIG);
    for (let i = 0; i < 600; i++) {
      a.tick();
      b.tick();
    }
    expect(snapshot(a.world)).toBe(snapshot(b.world));
  });
});
