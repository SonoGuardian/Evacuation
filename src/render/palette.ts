import type { RoleId } from '../data/roles';
import type { ZombieTypeId } from '../data/zombies';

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
  doorOpen: 0x1a1510,
  window: 0x6f8390,
  windowFrame: 0x15171a,
  roof: 0x2b2a27,
  roofEdge: 0x3a3834,
  roofRidge: 0x34322e,
  car: 0x3b4246,
  carShade: 0x2a2f32,
  carGlass: 0x1c2125,
  barrier: 0x55544d,
  barrierShade: 0x3f3e39,
  furniture: 0x4a3f33,
  dumpster: 0x34433a,
  dumpsterLid: 0x26302a,
  container: 0x8a7350,
  containerMed: 0x7d5a55,
  containerAmmo: 0x5f6b4a,
  containerSearched: 0x3a3631,
  searchProgress: 0xc8b27a,
  furnitureShade: 0x2e2720,
  tree: 0x34402c,
  treeShade: 0x1e2419,
  unitOutline: 0x0c0e10,
  unitText: '#0c0e10',
  selection: 0xd8dfb0,
  orderLine: 0x9fb38a,
  queuedLine: 0xd09a48,
  boxFill: 0xd8dfb0,
  hold: 0xb0b8c0,
  noise: 0xc8b890,
  /** Last-seen zombie ghosts (dashed outline + ?). */
  ghost: 0x9a9f86,
  ghostText: '#9a9f86',
  zone: 0x9fb38a,
  caseBody: 0x8a7046,
  caseEdge: 0x2a2219,
  deadMark: 0x4a2622,
  deadSoldier: 0x50534f,
  tracer: 0xe6dcb4,
  focus: 0xb0503e,
  hpBack: 0x14161a,
  hpSquad: 0x8fa070,
  hpZombie: 0x9a5a4a,
  fog: 0x05070a,
  fogAlpha: 0.6,
  /** Never-seen tiles (fog memory). */
  unseen: 0x090b0e,
} as const;

export const ROLE_COLORS: Record<RoleId, number> = {
  assault: 0x7d8a5c,
  marksman: 0x627b8c,
  medic: 0x9a6a5e,
};

export function roleColor(id: RoleId): number {
  return ROLE_COLORS[id] ?? 0x888888;
}

/** Look of each zombie type: body color, outline/core color, radius in tiles. */
export const ZOMBIE_STYLES: Record<ZombieTypeId, { body: number; dark: number; radius: number }> = {
  walker: { body: 0x5e6450, dark: 0x3d4234, radius: 0.32 },
  runner: { body: 0x7d7262, dark: 0x4a3f33, radius: 0.26 },
};
