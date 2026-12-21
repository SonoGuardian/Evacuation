/** Player knowledge under fog (render/UI only, never sim state). Times in sim seconds. */
export const INTEL = {
  /** A "last seen" ghost of a zombie fades out after this long. */
  ghostSeconds: 20,
  /** Event log lines disappear after this long. */
  logSeconds: 8,
  /** Event log lines shown (wide screens; narrow screens show only the newest). */
  logLines: 4,
} as const;
