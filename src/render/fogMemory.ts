import type { World } from '../sim/world';

/**
 * What the player remembers (TASK 8d): tiles ever seen and doors as last seen. View state only,
 * kept by the renderer; the sim has its own sampled `explored` counter for the report.
 */
export class FogMemory {
  seen: Uint8Array = new Uint8Array(0);
  doors: number[] = [];
  /** Bumped whenever `seen` or `doors` change, so views can skip redraws. */
  version = 0;
  private reveals = 0;

  update(world: World, visible: Uint8Array): void {
    const { map } = world;
    const n = map.width * map.height;
    if (this.seen.length !== n) {
      this.seen = new Uint8Array(n);
      this.doors = map.doorOpen.map(() => 0);
      this.reveals = 0;
      this.version++;
    }
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (!visible[i]) continue;
      if (!this.seen[i]) {
        this.seen[i] = 1;
        changed = true;
      }
      if (this.doors[i] !== map.doorOpen[i]) {
        this.doors[i] = map.doorOpen[i];
        changed = true;
      }
    }
    // Intel reveals: remembered as seen (no live view there).
    for (; this.reveals < world.reveals.length; this.reveals++) {
      const r = world.reveals[this.reveals];
      for (let y = Math.max(0, Math.floor(r.y - r.radius)); y <= Math.min(map.height - 1, Math.ceil(r.y + r.radius)); y++) {
        for (let x = Math.max(0, Math.floor(r.x - r.radius)); x <= Math.min(map.width - 1, Math.ceil(r.x + r.radius)); x++) {
          const i = y * map.width + x;
          if (!this.seen[i] && Math.hypot(x + 0.5 - r.x, y + 0.5 - r.y) <= r.radius) {
            this.seen[i] = 1;
            changed = true;
          }
        }
      }
    }
    if (changed) this.version++;
  }
}
