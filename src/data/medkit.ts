/** Medic field medkit (6f). Times in seconds, distances in tiles. */
export const MEDKIT = {
  /** The medic must stay within this distance of the patient. */
  range: 1.5,
  channelSeconds: 3,
  /** Heals this fraction of the patient's max HP. */
  healPct: 0.4,
  /** Single-mission mode has no reserve: medkits are unlimited there. */
  unlimitedInSingleMission: true,
} as const;
