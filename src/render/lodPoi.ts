import { hintCenter } from '../sim/objective';
import type { World } from '../sim/world';

export interface Poi {
  key: string;
  x: number;
  y: number;
}

/** Which points of interest get a fixed-size icon when zoomed out (pure, tested). */
export function pointsOfInterest(world: World, seen: Uint8Array): Poi[] {
  const out: Poi[] = [];
  const W = world.map.width;
  for (const c of world.containers) if (c.state !== 'searched' && seen[c.y * W + c.x]) out.push({ key: 'poi.container', x: c.x + 0.5, y: c.y + 0.5 });
  const o = world.objective;
  for (const item of o.items) {
    if (item.carriedBy !== null) continue;
    const p = item.hint ? hintCenter(item.pos, item.hint) : item.pos;
    out.push({ key: item.hint ? 'poi.hint' : 'poi.item', x: p.x, y: p.y });
  }
  if (o.zone) {
    const exact = { x: o.zone.x + 0.5, y: o.zone.y + 0.5 };
    const p = o.zoneHint ? hintCenter(exact, o.zoneHint) : exact;
    out.push({ key: o.zoneHint ? 'poi.hint' : 'poi.extraction', x: p.x, y: p.y });
  }
  return out;
}
