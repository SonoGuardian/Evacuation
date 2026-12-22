import { PROP_ART, CONTAINER_ART } from '../../data/art/props';
import type { ArtKind } from '../../data/art/kinds';
import type { Swatch } from '../../data/art/types';
import { t } from '../../i18n/en';
import { SURFACE, STREET, TILE } from '../../sim/map';
import type { TilePos } from '../../sim/types';
import { isAlive, type Zombie } from '../../sim/unit';
import { type World, soldierOf } from '../../sim/world';

/** What the inspect card shows for one tile (TASK 9g). */
export interface InspectCard {
  icon: Swatch | null;
  name: string;
  rule: string;
  /** Building type with entered / searched state, when the tile is inside one. */
  building: string[] | null;
}

export interface InspectView {
  /** Fog memory: 1 = the squad has seen this tile. */
  seen: Uint8Array;
  /** Door states as last seen. */
  doors: readonly number[];
  /** Zombies the squad sees now. */
  visibleZombies: ReadonlySet<number>;
}

const kind = (k: ArtKind): [string, string] => {
  const s = t.art.legend.kinds[k];
  return s ? [s[0], s[1]] : [k, ''];
};

export type ZombieState = 'sleeping' | 'wandering' | 'chasing' | 'investigating' | 'standing';

/** How a zombie reads on the map (badge and inspect card). */
export function zombieState(z: Zombie): ZombieState {
  if (z.targetId !== null) return 'chasing';
  if (z.investigate) return 'investigating';
  return z.idle;
}

/**
 * Builds the inspect card for a tile from what the squad knows: unexplored tiles say so, zombies show
 * only while visible, doors show their last seen state. Pure; the HUD draws it.
 */
export function inspectTile(world: World, tile: TilePos, view: InspectView): InspectCard {
  const map = world.map;
  if (tile.x < 0 || tile.y < 0 || tile.x >= map.width || tile.y >= map.height) return { icon: null, name: t.art.inspect.unexplored[0], rule: t.art.inspect.unexplored[1], building: null };
  const i = tile.y * map.width + tile.x;
  if (!view.seen[i]) return { icon: null, name: t.art.inspect.unexplored[0], rule: t.art.inspect.unexplored[1], building: null };
  const building = buildingLines(world, map.buildingId[i]);
  const near = (p: { x: number; y: number }) => Math.abs(p.x - (tile.x + 0.5)) <= 0.6 && Math.abs(p.y - (tile.y + 0.5)) <= 0.6;
  const unit = world.units.find((u) => isAlive(u) && near(u.pos));
  if (unit) {
    const s = soldierOf(world, unit);
    return { icon: null, name: s ? `${s.callsign}` : String(unit.id), rule: t.roles[unit.roleId].name, building };
  }
  const z = world.zombies.find((zb) => isAlive(zb) && view.visibleZombies.has(zb.id) && near(zb.pos));
  if (z) {
    const st = zombieState(z);
    const badge = st === 'standing' ? 'badge.wandering' : (`badge.${st}` as ArtKind);
    return { icon: { kind: badge, state: 'default' }, name: t.zombies[z.type], rule: t.art.inspect.states[st], building };
  }
  const c = world.containers.find((ct) => ct.x === tile.x && ct.y === tile.y);
  if (c) {
    const k = CONTAINER_ART[c.kind];
    const searched = c.state === 'searched';
    return { icon: { kind: k, state: searched ? 'searched' : 'unsearched' }, name: kind(k)[0], rule: searched ? t.art.inspect.searched : `${t.art.inspect.unsearched}. ${kind(k)[1]}`, building };
  }
  const tileType = map.tiles[i];
  if (tileType === TILE.Door) {
    const open = view.doors[i] === 1;
    return { icon: { kind: 'door', state: open ? 'open' : 'closed' }, name: `${kind('door')[0]}: ${open ? t.art.inspect.doorOpen : t.art.inspect.doorClosed}`, rule: kind('door')[1], building };
  }
  if (tileType === TILE.Window) return { icon: { kind: 'window', state: 'default' }, name: kind('window')[0], rule: kind('window')[1], building };
  if (tileType === TILE.Wall) return { icon: { kind: 'wall', state: 'default' }, name: kind('wall')[0], rule: kind('wall')[1], building };
  if (tileType === TILE.Cover) {
    const prop = map.props.find((p) => tile.x >= p.x && tile.x < p.x + p.w && tile.y >= p.y && tile.y < p.y + p.h);
    const k: ArtKind = prop ? (prop.kind === 'car' ? 'prop.sedan' : (PROP_ART[prop.kind].kinds.find((x) => t.art.legend.kinds[x]) ?? 'prop.jersey')) : 'prop.jersey';
    return { icon: { kind: k, state: k === 'prop.sedan' ? 'intact' : 'default' }, name: kind(k)[0], rule: kind(k)[1], building };
  }
  const s = map.surface[i];
  if (s === SURFACE.Interior) return { icon: null, name: t.art.inspect.floor[0], rule: t.art.inspect.floor[1], building };
  const g: ArtKind = s === SURFACE.Street ? (map.streetClass[i] === STREET.Alley ? 'ground.alley' : 'ground.road') : 'ground.sidewalk';
  return { icon: { kind: g, state: 'default' }, name: kind(g)[0], rule: kind(g)[1], building };
}

function buildingLines(world: World, id: number): string[] | null {
  if (id < 0) return null;
  const b = world.map.buildings[id];
  if (!b) return null;
  const type = t.run.briefing.buildingTypes[b.type] ?? b.type;
  const inside = world.containers.filter((c) => c.buildingId === id);
  const lines = [t.art.inspect.building(type), world.visitedBuildings.includes(id) ? t.art.inspect.visited : t.art.inspect.notVisited];
  if (inside.length > 0) lines.push(t.art.inspect.containers(inside.filter((c) => c.state === 'searched').length, inside.length));
  return lines;
}
