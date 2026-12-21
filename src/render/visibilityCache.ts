import { isAlive } from '../sim/unit';
import { squadSees, visibleTiles } from '../sim/visibility';
import type { World } from '../sim/world';

/** What the player may see this tick. Recomputed only when the sim tick (or reveal flag) changes. */
export class VisibilityCache {
  tiles: Uint8Array = new Uint8Array(0);
  zombies = new Set<number>();
  private tick = -1;
  private reveal = false;

  update(world: World, reveal: boolean): void {
    if (world.tick === this.tick && reveal === this.reveal && this.tiles.length > 0) return;
    this.tick = world.tick;
    this.reveal = reveal;
    this.tiles = reveal ? new Uint8Array(world.map.width * world.map.height).fill(1) : visibleTiles(world);
    this.zombies.clear();
    for (const z of world.zombies) {
      if (isAlive(z) && (reveal || squadSees(world, z.pos))) this.zombies.add(z.id);
    }
  }
}
