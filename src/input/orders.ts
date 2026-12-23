import type { ResourceId } from '../data/resources';
import { SEARCH } from '../data/containers';
import { t } from '../i18n/en';
import { nextFireMode } from '../data/fireModes';
import type { FormationId } from '../data/formations';
import { getRole } from '../data/roles';
import { effectiveFireMode, effectiveFormation, effectiveGait } from '../sim/pending';
import { devSpawnZombie, focusFire, holdPosition, moveTo, search, setFireMode, setFormation, setGait, useMedkit } from '../sim/commands';
import type { Container } from '../sim/containers';
import type { SimController } from '../sim/controller';
import type { TilePos } from '../sim/types';
import { isAlive } from '../sim/unit';
import type { InputContext } from './context';
import { unitAt } from './picking';
import { pickRadius, screenToTile, screenToTileUnits } from './pointerUtil';
import type { Selection } from './selection';

/** The single place where player intent becomes Commands. Mouse, touch, keys and HUD all call these. */
export function orderMove(controller: SimController, selection: Selection, target: TilePos): boolean {
  const ids = selection.list;
  if (ids.length === 0) return false;
  controller.issue(moveTo(ids, target));
  return true;
}

export function orderHold(controller: SimController, selection: Selection): boolean {
  const ids = selection.list;
  if (ids.length === 0) return false;
  controller.issue(holdPosition(ids));
  return true;
}

export function orderFocus(controller: SimController, selection: Selection, targetId: number): boolean {
  const ids = selection.list;
  if (ids.length === 0) return false;
  controller.issue(focusFire(ids, targetId));
  return true;
}

/**
 * The context action at a screen point (right click / tap on the map with soldiers selected):
 * on a zombie = focus fire, on a known unsearched container = the nearest selected soldier searches it,
 * anywhere else = move there.
 */
export function orderAt(ctx: InputContext, sx: number, sy: number, minPickTiles: number): boolean {
  const { controller, selection } = ctx;
  const visible = controller.world.zombies.filter((z) => ctx.visibility.zombies.has(z.id));
  const zombie = unitAt(visible, screenToTileUnits(ctx, sx, sy), pickRadius(ctx, minPickTiles));
  if (zombie) return orderFocus(controller, selection, zombie.id);
  const container = containerAt(ctx, screenToTileUnits(ctx, sx, sy), Math.max(0.6, pickRadius(ctx, minPickTiles)));
  if (container && orderSearch(controller, selection, container)) return true;
  const tile = screenToTile(ctx, sx, sy);
  const ok = orderMove(controller, selection, tile);
  if (ok) ctx.view.ping = tile;
  return ok;
}

/** A closed container the player knows about (outdoors, or in an entered building) near point p. */
export function containerAt(ctx: InputContext, p: { x: number; y: number }, radius: number): Container | null {
  const w = ctx.controller.world;
  let best: Container | null = null;
  let bestD = radius;
  for (const c of w.containers) {
    if (c.state !== 'closed') continue;
    if (c.buildingId >= 0 && !ctx.dev.revealMap && !w.visitedBuildings.includes(c.buildingId)) continue;
    const d = Math.hypot(c.x + 0.5 - p.x, c.y + 0.5 - p.y);
    if (d <= bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/** The selected soldier closest to the container searches it (the others keep their orders). */
export function orderSearch(controller: SimController, selection: Selection, c: Container): boolean {
  const units = controller.world.units.filter((u) => isAlive(u) && selection.selected.has(u.id));
  const d = (u: (typeof units)[number]) => Math.hypot(u.pos.x - c.x - 0.5, u.pos.y - c.y - 0.5);
  const nearest = units.sort((a, b) => d(a) - d(b) || a.id - b.id)[0];
  if (!nearest) return false;
  controller.issue(search(nearest.id, c.id));
  return true;
}

/**
 * A known, unsearched container within search range of a selected living soldier (the "Search"
 * prompt, TASK 8h). Containers inside buildings count once the building was entered.
 */
export function nearbyContainer(controller: SimController, selection: Selection): Container | null {
  const w = controller.world;
  const units = w.units.filter((u) => isAlive(u) && selection.selected.has(u.id) && !u.search);
  let best: Container | null = null;
  let bestD = SEARCH.range + 0.5;
  for (const c of w.containers) {
    if (c.state !== 'closed') continue;
    if (c.buildingId >= 0 && !w.visitedBuildings.includes(c.buildingId)) continue;
    for (const u of units) {
      const d = Math.hypot(u.pos.x - c.x - 0.5, u.pos.y - c.y - 0.5);
      if (d <= bestD) {
        best = c;
        bestD = d;
      }
    }
  }
  return best;
}

/** "Search" button / R key: search the nearest container next to the selection. */
export function orderSearchNearby(controller: SimController, selection: Selection): boolean {
  const c = nearbyContainer(controller, selection);
  return c ? orderSearch(controller, selection, c) : false;
}

/**
 * While paused, a tap/click on a queued move marker cancels that order. Returns true if it did.
 * The marker is the order's target tile; the pick radius is the same as for units.
 */
export function cancelQueuedAt(ctx: InputContext, sx: number, sy: number, minPickTiles: number): boolean {
  const { controller } = ctx;
  if (!controller.paused) return false;
  const p = screenToTileUnits(ctx, sx, sy);
  const r = Math.max(0.7, pickRadius(ctx, minPickTiles));
  const index = controller.pendingCommands.findIndex(
    (c) => c.type === 'MoveTo' && Math.hypot(c.target.x + 0.5 - p.x, c.target.y + 0.5 - p.y) <= r,
  );
  if (index < 0) return false;
  controller.cancelPending(index);
  ctx.view.notice = t.hud.orderCancelled;
  return true;
}

/** Dev menu placement mode: spawn the chosen zombie type at a screen point. Returns false if not placing. */
export function devPlaceAt(ctx: InputContext, sx: number, sy: number): boolean {
  const type = ctx.dev.placing;
  if (!type) return false;
  ctx.controller.issue(devSpawnZombie(type, screenToTile(ctx, sx, sy)));
  return true;
}

/** Cycle Free -> Return -> Hold for the selection, starting from the first selected soldier's mode. */
export function orderCycleFireMode(controller: SimController, selection: Selection): boolean {
  const ids = selection.list;
  const first = controller.world.units.find((u) => u.id === ids[0]);
  if (!first) return false;
  controller.issue(setFireMode(ids, nextFireMode(effectiveFireMode(controller, first))));
  return true;
}

/** Toggle walk/sneak for the selection, based on the first selected soldier. */
export function orderToggleGait(controller: SimController, selection: Selection): boolean {
  const ids = selection.list;
  const first = controller.world.units.find((u) => u.id === ids[0]);
  if (!first) return false;
  controller.issue(setGait(ids, effectiveGait(controller, first) === 'sneak' ? 'walk' : 'sneak'));
  return true;
}

/** Set the squad formation (picked from the Formation menu). No-op if it is already the queued one. */
export function orderFormation(controller: SimController, formation: FormationId): void {
  if (effectiveFormation(controller) !== formation) controller.issue(setFormation(formation));
}

/** Medic + wounded ally in the selection: the patient (most wounded) and the medic, or null. */
export function healPair(controller: SimController, selection: Selection): { medicId: number; targetId: number } | null {
  const units = controller.world.units.filter((u) => isAlive(u) && selection.selected.has(u.id));
  const medic = units.find((u) => getRole(u.roleId).fieldMedic);
  if (!medic) return null;
  const wounded = units.filter((u) => u.id !== medic.id && u.hp < u.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id);
  return wounded[0] ? { medicId: medic.id, targetId: wounded[0].id } : null;
}

/** Field medkit: the selected medic treats the most wounded selected ally. */
export function orderHeal(controller: SimController, selection: Selection): boolean {
  const pair = healPair(controller, selection);
  if (!pair) return false;
  controller.issue(useMedkit(pair.medicId, pair.targetId));
  return true;
}

export function selectAll(controller: SimController, selection: Selection): void {
  selection.set(controller.world.units.filter(isAlive).map((u) => u.id));
}

/** Drop part of the haul at the first selected soldier's feet (TASK 13c); works with nobody selected too. */
export function orderDropLoot(controller: SimController, selection: Selection, resourceId: ResourceId, amount: number): void {
  controller.issue({ type: 'DropLoot', unitIds: [...selection.list], resourceId, amount });
}
