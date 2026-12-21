/** Simulation timing constants. */
export const SIM_CONFIG = {
  /** Fixed simulation rate. */
  ticksPerSecond: 20,
  /** Safety cap so a long frame (tab in background) does not run thousands of ticks at once. */
  maxTicksPerAdvance: 10,
  /** Selectable game speeds, cycled by the speed button. */
  speeds: [1, 2] as readonly number[],
  /** Default seed when none is given in the URL. */
  defaultSeed: 1337,
} as const;
