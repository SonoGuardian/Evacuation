import type { Command } from './commands';
import { applyCommand } from './orders';
import { stepWorld } from './step';
import type { World } from './world';

export interface ControllerConfig {
  ticksPerSecond: number;
  maxTicksPerAdvance: number;
  speeds: readonly number[];
}

/**
 * Fixed-timestep loop controller. Owns pause and game speed.
 * Commands are never applied immediately: they are queued and applied at the start of the
 * next tick. While paused no ticks run, so orders stay queued (and visible as markers)
 * until the player resumes. This keeps replays deterministic: same seed + same commands
 * at the same ticks = same state.
 */
export class SimController {
  readonly world: World;
  readonly config: ControllerConfig;
  private queue: Command[] = [];
  private accumulatorMs = 0;
  private _paused = false;
  private speedIndex = 0;

  constructor(world: World, config: ControllerConfig) {
    this.world = world;
    this.config = config;
  }

  get paused(): boolean {
    return this._paused;
  }

  get speed(): number {
    return this.config.speeds[this.speedIndex];
  }

  get tickMs(): number {
    return 1000 / this.config.ticksPerSecond;
  }

  /** Commands waiting to be applied (all orders given during pause). */
  get pendingCommands(): readonly Command[] {
    return this.queue;
  }

  issue(cmd: Command): void {
    this.queue.push(cmd);
  }

  pause(): void {
    this._paused = true;
  }

  resume(): void {
    this._paused = false;
  }

  togglePause(): void {
    this._paused = !this._paused;
  }

  setSpeed(speed: number): void {
    const i = this.config.speeds.indexOf(speed);
    if (i >= 0) this.speedIndex = i;
  }

  cycleSpeed(): void {
    this.speedIndex = (this.speedIndex + 1) % this.config.speeds.length;
  }

  /** Feed real elapsed time; runs as many fixed ticks as it covers. Returns ticks run. */
  advance(realMs: number): number {
    if (this._paused || this.world.outcome) return 0;
    this.accumulatorMs += realMs * this.speed;
    const max = this.config.maxTicksPerAdvance * this.speed;
    let ran = 0;
    while (this.accumulatorMs >= this.tickMs && ran < max) {
      this.tick();
      this.accumulatorMs -= this.tickMs;
      ran++;
    }
    if (ran >= max) this.accumulatorMs = 0; // drop backlog instead of spiralling
    return ran;
  }

  /** Run exactly one tick (does nothing while paused or after the mission ended). Applies queued commands first. */
  tick(): void {
    if (this._paused || this.world.outcome) return;
    const cmds = this.queue;
    this.queue = [];
    for (const cmd of cmds) applyCommand(this.world, cmd);
    stepWorld(this.world, 1 / this.config.ticksPerSecond);
  }
}
