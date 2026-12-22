import { rng } from '../hash';
import { type Ctx, type Drawer, type PaintParams, U, circle, line, rect, rrect, shade } from './util';

/**
 * Vehicles seen from above (TASK 9d), length along y (1 x 2 tiles; `compact` fits 1 x 1).
 * Body colour from the variant; `wrecked` = burnt patches, no glass, a wheel off.
 */
export const VEHICLE_COLORS = [0x5d6468, 0x6f5a48, 0x4c5a52, 0x7c7d78, 0x5a4a4c] as const;

const GLASS = 0x1f272c;
const TYRE = 0x141516;

function body(c: Ctx, p: PaintParams, len: number, inset: number, roofFrom: number, roofTo: number, bed = false): void {
  const color = VEHICLE_COLORS[p.variant % VEHICLE_COLORS.length];
  const wreck = p.state === 'wrecked';
  const paint = wreck ? shade(color, -0.45) : color;
  const x0 = inset;
  const w = U - inset * 2;
  // Tyres peek out at the corners.
  for (const [tx, ty] of [[x0 - 1.5, len * 0.16], [U - x0 - 1.5, len * 0.16], [x0 - 1.5, len * 0.74], [U - x0 - 1.5, len * 0.74]]) {
    if (wreck && tx > U / 2 && ty > len / 2) continue;
    rect(c, tx, ty, 3, len * 0.12, TYRE);
  }
  rrect(c, x0, 2, w, len - 4, 5, paint);
  rrect(c, x0 + 0.8, 2.8, w - 1.6, len - 5.6, 4.4, shade(paint, 0.12));
  // Bonnet / boot lines, windscreens and roof.
  const glass = wreck ? 0x2a2420 : GLASS;
  rrect(c, x0 + 2, len * roofFrom - 4, w - 4, 4.5, 1.5, glass); // windscreen
  if (!bed) rrect(c, x0 + 2.5, len * roofTo, w - 5, 3.5, 1.5, glass); // rear window
  rrect(c, x0 + 2.2, len * roofFrom + 1, w - 4.4, len * (roofTo - roofFrom) - 1, 2.5, shade(paint, -0.08));
  if (bed) {
    rect(c, x0 + 2, len * roofTo + 1, w - 4, len * (0.94 - roofTo), shade(paint, -0.3));
    line(c, x0 + 2, len * roofTo + 1, U - x0 - 2, len * roofTo + 1, shade(paint, 0.2), 0.8);
  }
  if (!wreck) {
    rect(c, x0 + 1.5, 2.2, 3, 1.2, 0xd8d0a8); // headlights
    rect(c, U - x0 - 4.5, 2.2, 3, 1.2, 0xd8d0a8);
    rect(c, x0 + 1.5, len - 3.4, 3, 1, 0x8a2e22);
    rect(c, U - x0 - 4.5, len - 3.4, 3, 1, 0x8a2e22);
    return;
  }
  const next = rng(p.seed + 99);
  for (let i = 0; i < 5; i++) circle(c, x0 + next() * w, 4 + next() * (len - 8), 2 + next() * 4, 0x161210, 0.55);
}

export const VEHICLE_DRAWERS: Record<'prop.sedan' | 'prop.van' | 'prop.pickup' | 'prop.compact', Drawer> = {
  'prop.sedan': (c, p) => body(c, p, U * 2, 5, 0.34, 0.7),
  'prop.van': (c, p) => body(c, p, U * 2, 4, 0.16, 0.92),
  'prop.pickup': (c, p) => body(c, p, U * 2, 4.5, 0.3, 0.56, true),
  'prop.compact': (c, p) => body(c, p, U, 6, 0.34, 0.68),
};
