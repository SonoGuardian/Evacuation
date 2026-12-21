import { describe, expect, it } from 'vitest';
import { INTEL } from '../src/data/intel';
import { GhostTracker } from '../src/render/ghosts';
import { makeZombie, testWorld } from './helpers';

const c = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
const TPS = 20;

/** Tracker driven by hand: which zombies and tiles are "visible" each tick. */
function setup() {
  const world = testWorld(['........'], [], [makeZombie(5, c(2, 0))]);
  const tracker = new GhostTracker();
  const tiles = new Uint8Array(8);
  const step = (visible: number[], seenTiles: number[]) => {
    tiles.fill(0);
    for (const x of seenTiles) tiles[x] = 1;
    tracker.update(world, new Set(visible), tiles, TPS);
    world.tick++;
  };
  return { world, tracker, step };
}

describe('last-seen ghosts', () => {
  it('appear where a living zombie leaves vision', () => {
    const { world, tracker, step } = setup();
    step([5], [0, 1, 2]);
    expect(tracker.ghosts.size).toBe(0);
    world.zombies[0].pos = c(3, 0);
    step([], [0, 1, 2]);
    expect(tracker.ghosts.get(5)?.pos).toEqual(c(3, 0));
  });

  it('disappear when the zombie is seen again, its tile is seen empty, or after the timeout', () => {
    const a = setup();
    a.step([5], [2]);
    a.world.zombies[0].pos = c(3, 0);
    a.step([], [2]);
    a.step([5], [3]);
    expect(a.tracker.ghosts.size).toBe(0);

    const b = setup();
    b.step([5], [2]);
    b.world.zombies[0].pos = c(3, 0);
    b.step([], [2]);
    b.step([], [3]); // tile seen, zombie not there (from the player's view)
    expect(b.tracker.ghosts.size).toBe(0);

    const d = setup();
    d.step([5], [2]);
    d.world.zombies[0].pos = c(3, 0);
    d.step([], [2]);
    for (let i = 0; i < INTEL.ghostSeconds * TPS; i++) d.step([], []);
    expect(d.tracker.ghosts.size).toBe(1);
    d.step([], []);
    d.step([], []);
    expect(d.tracker.ghosts.size).toBe(0);
  });

  it('a zombie killed in view leaves no ghost', () => {
    const { world, tracker, step } = setup();
    step([5], [2]);
    world.zombies[0].diedAt = world.tick;
    step([], [2]);
    expect(tracker.ghosts.size).toBe(0);
  });
});
