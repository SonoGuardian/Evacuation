/** Mission report (TASK 7b): caps keep it bounded; thresholds define timeline milestones. */
export const REPORT = {
  /** One history sample per sim second; 900 s = 15 minutes. */
  historyCap: 900,
  /** Position samples per soldier (one per second). */
  traceCapPerUnit: 900,
  timelineCap: 200,
  killLogCap: 500,
  /** A noise burst = at least this many shots within `noiseBurstWindow` seconds. */
  noiseBurstShots: 6,
  noiseBurstWindow: 3,
  /** Contacts closer together than this are one timeline entry (with a count). */
  contactGroupSeconds: 5,
} as const;
