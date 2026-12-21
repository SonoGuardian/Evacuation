import { INTEL } from '../data/intel';
import { type Vec2, tileOf } from '../sim/types';
import { isAlive } from '../sim/unit';
import type { World } from '../sim/world';

export interface Ghost {
  zombieId: number;
  pos: Vec2;
  /** Sim tick when it was last seen. */
  tick: number;
}

/**
 * "Last seen" markers: player knowledge, not game state, so it lives outside src/sim.
 * A zombie that leaves the squad's vision alive leaves a ghost where it vanished. The ghost goes
 * away when the zombie is seen again, its tile is seen again without it, or after INTEL.ghostSeconds.
 * Ghosts are not targets (input only picks visible zombies).
 */
export class GhostTracker {
  readonly ghosts = new Map<number, Ghost>();
  private wasVisible = new Set<number>();
  private tick = -1;

  update(world: World, visibleZombies: ReadonlySet<number>, visibleTiles: Uint8Array, ticksPerSecond: number): void {
    if (world.tick === this.tick) return;
    this.tick = world.tick;
    const maxAge = INTEL.ghostSeconds * ticksPerSecond;
    for (const z of world.zombies) {
      if (visibleZombies.has(z.id)) {
        this.ghosts.delete(z.id);
      } else if (this.wasVisible.has(z.id) && isAlive(z)) {
        this.ghosts.set(z.id, { zombieId: z.id, pos: { ...z.pos }, tick: world.tick });
      }
    }
    for (const [id, g] of this.ghosts) {
      const t = tileOf(g.pos);
      const tileSeen = visibleTiles[t.y * world.map.width + t.x] === 1;
      if (tileSeen || world.tick - g.tick > maxAge) this.ghosts.delete(id);
    }
    this.wasVisible = new Set(visibleZombies);
  }
}
