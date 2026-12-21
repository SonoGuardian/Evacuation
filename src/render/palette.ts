import type { RoleId } from '../data/roles';

/** Dark, muted palette. Colors are 0xRRGGBB. */
export const PALETTE = {
  background: 0x0c0e10,
  street: 0x222528,
  streetMark: 0x2f3235,
  sidewalk: 0x2d2f31,
  sidewalkEdge: 0x26282a,
  interior: 0x37332d,
  interiorGrid: 0x312d28,
  wall: 0x15171a,
  wallTop: 0x3c3f43,
  door: 0x5b4733,
  doorFrame: 0x2a2219,
  car: 0x3b4246,
  carShade: 0x2a2f32,
  carGlass: 0x1c2125,
  barrier: 0x55544d,
  barrierShade: 0x3f3e39,
  unitOutline: 0x0c0e10,
  unitText: '#0c0e10',
  selection: 0xd8dfb0,
  orderLine: 0x9fb38a,
  queuedLine: 0xd09a48,
  boxFill: 0xd8dfb0,
  hold: 0xb0b8c0,
  walker: 0x5e6450,
  walkerDark: 0x3d4234,
  deadMark: 0x4a2622,
  deadSoldier: 0x50534f,
  tracer: 0xe6dcb4,
  focus: 0xb0503e,
  hpBack: 0x14161a,
  hpSquad: 0x8fa070,
  hpZombie: 0x9a5a4a,
  fog: 0x05070a,
  fogAlpha: 0.6,
} as const;

export const ROLE_COLORS: Record<RoleId, number> = {
  assault: 0x7d8a5c,
  marksman: 0x627b8c,
  medic: 0x9a6a5e,
};

export function roleColor(id: RoleId): number {
  return ROLE_COLORS[id] ?? 0x888888;
}
