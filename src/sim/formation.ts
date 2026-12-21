import { type FormationDef, type FormationId, getFormation } from '../data/formations';
import { nearestWalkableTiles } from './map';
import { type TilePos, type Vec2, tileOf } from './types';
import { type Unit, isAlive } from './unit';
import { type World, findUnit } from './world';

/** Unit id -> destination tile for one group move. */
export type MovePlan = Map<number, TilePos>;

/** Candidate tiles near the target considered for each formation slot (BFS order from the target). */
const SLOT_CANDIDATES_PER_UNIT = 12;
const MIN_SLOT_CANDIDATES = 40;

/** Direction from `from` toward `to`, snapped to one of 8 grid directions (components in -1..1). */
export function facing8(from: Vec2, to: Vec2): TilePos {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const step = Math.round(angle / (Math.PI / 4));
  const a = step * (Math.PI / 4);
  return { x: Math.round(Math.cos(a)), y: Math.round(Math.sin(a)) };
}

/**
 * Raw slot tiles of a formation around `target` facing `dir` (before snapping to walkable tiles).
 * `right` is the facing turned 90 degrees clockwise (y points down). Diagonal facings use the
 * unnormalized grid diagonal so slots stay on distinct tiles.
 */
export function formationSlots(def: FormationDef, target: TilePos, dir: TilePos): TilePos[] {
  const right = { x: -dir.y, y: dir.x };
  return def.slots.map((s) => ({
    x: target.x + Math.round(s.forward * dir.x + s.right * right.x),
    y: target.y + Math.round(s.forward * dir.y + s.right * right.y),
  }));
}

/** Units sorted for slot filling: by the formation's role priority, then by id. */
export function slotOrder(def: FormationDef, units: readonly Unit[]): Unit[] {
  const rank = (u: Unit) => {
    const i = def.slotPriority.indexOf(u.roleId);
    return i < 0 ? def.slotPriority.length : i;
  };
  return [...units].sort((a, b) => rank(a) - rank(b) || a.id - b.id);
}

/**
 * Where each unit of a group move ends up. Pure (reads the world only), so the renderer can show
 * the same slots for queued orders and previews. Single units and the `free` formation spread
 * over the nearest free tiles around the target; formations place units on their slots, each
 * snapped to the nearest free walkable tile reachable around the target.
 */
export function planGroupMove(
  world: World,
  unitIds: readonly number[],
  target: TilePos,
  formation: FormationId = world.formation,
): MovePlan {
  const units: Unit[] = [];
  for (const id of unitIds) {
    const u = findUnit(world, id);
    if (u && isAlive(u) && !units.includes(u)) units.push(u);
  }
  const reserved = reservedTiles(world, units);
  if (units.length < 2 || formation === 'free') return spreadPlan(world, units, target, reserved);
  const def = getFormation(formation);
  const dir = facing8(centroid(units), { x: target.x + 0.5, y: target.y + 0.5 });
  const slots = formationSlots(def, target, dir);
  const count = Math.max(MIN_SLOT_CANDIDATES, units.length * SLOT_CANDIDATES_PER_UNIT);
  const candidates = nearestWalkableTiles(world.map, target, count, (t) => !reserved.has(key(t)));
  const used = new Set<string>();
  const plan: MovePlan = new Map();
  const ordered = slotOrder(def, units);
  ordered.forEach((u, i) => {
    const slot = slots[i] ?? target;
    let best: TilePos | null = null;
    let bestD = Infinity;
    for (const c of candidates) {
      if (used.has(key(c))) continue;
      const d = Math.hypot(c.x - slot.x, c.y - slot.y);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    if (!best) return;
    used.add(key(best));
    plan.set(u.id, best);
  });
  return plan;
}

/** `free`: nearest free walkable tiles around the target; each goes to the closest remaining unit. */
function spreadPlan(world: World, units: readonly Unit[], target: TilePos, reserved: Set<string>): MovePlan {
  const plan: MovePlan = new Map();
  const spots = nearestWalkableTiles(world.map, target, units.length, (t) => !reserved.has(key(t)));
  const remaining = [...units];
  for (const spot of spots) {
    remaining.sort((a, b) => dist2(a, spot) - dist2(b, spot) || a.id - b.id);
    const unit = remaining.shift();
    if (!unit) break;
    plan.set(unit.id, spot);
  }
  return plan;
}

function centroid(units: readonly Unit[]): Vec2 {
  let x = 0;
  let y = 0;
  for (const u of units) {
    x += u.pos.x;
    y += u.pos.y;
  }
  return { x: x / units.length, y: y / units.length };
}

/** Tiles other (non-commanded) living units stand on or are heading to. */
function reservedTiles(world: World, commanded: readonly Unit[]): Set<string> {
  const set = new Set<string>();
  for (const u of world.units) {
    if (commanded.includes(u) || !isAlive(u)) continue;
    set.add(key(u.moveTarget ?? tileOf(u.pos)));
  }
  return set;
}

function key(t: TilePos): string {
  return `${t.x},${t.y}`;
}

function dist2(u: Unit, t: TilePos): number {
  const dx = u.pos.x - (t.x + 0.5);
  const dy = u.pos.y - (t.y + 0.5);
  return dx * dx + dy * dy;
}
