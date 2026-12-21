import type { ZombieTypeId } from '../data/zombies';

/** Debug-only UI state, set from the dev menu. Never part of the sim. */
export class DevState {
  /** Show every zombie and remove fog (testing only). */
  revealMap = false;
  /** While set, clicking/tapping the map spawns this zombie type there. */
  placing: ZombieTypeId | null = null;
}
