/**
 * Movement noise and stealth. Distances in tiles, times in seconds.
 * `detectionFactor` scales how far an IDLE zombie notices a soldier (ZombieDef.idleSight).
 */
export type Gait = 'walk' | 'sneak';

export interface GaitDef {
  speedFactor: number;
  stepNoiseRadius: number;
  detectionFactor: number;
}

export const NOISE = {
  gait: {
    walk: { speedFactor: 1.0, stepNoiseRadius: 5, detectionFactor: 1.0 },
    sneak: { speedFactor: 0.5, stepNoiseRadius: 1.5, detectionFactor: 0.5 },
  } satisfies Record<Gait, GaitDef>,
  /** Opening a closed door (unit or zombie walks into it): a footstep-kind noise of this radius. */
  doorNoiseRadius: 3,
  /** A moving soldier makes one footstep sound this often. */
  stepNoiseIntervalSeconds: 0.4,
} as const;

export function getGait(gait: Gait): GaitDef {
  return NOISE.gait[gait];
}
