import { buildingArt } from '../../data/art/buildings';
import type { ArtKind } from '../../data/art/kinds';
import { PROP_ART, WRECK_SHARE, propHeight } from '../../data/art/props';
import { FOG, VISUALS } from '../../data/visuals';
import { type GridMap, type MapProp, SURFACE, TILE } from '../../sim/map';
import { groundArt } from './groundArt';
import { pick, unit } from './hash';
import { type MapArt, type Shade, type Stamp, stamp } from './stamps';

const NEUTRAL_WALL = 0xa8a8a4;
const BLACK = 0x000000;
const WHITE = 0xffffff;

/**
 * Everything static on the map as stamps and shades (TASK 9b-9d), in draw order. Pure and
 * deterministic (tile coords + map seed), so it is unit-tested and the same map always looks the same.
 * Doors, containers, roofs and fog change during play and are drawn by their own views.
 */
export function buildMapArt(map: GridMap, seed: number, trunks: readonly { x: number; y: number }[] = []): MapArt {
  const trunkTiles = new Set(trunks.map((t) => t.y * map.width + t.x));
  const { ground, decals, floors } = groundArt(map, seed);
  const art: MapArt = { ground, decals, floors, shadows: [], props: [], walls: [], edges: [] };
  interiorShade(map, art.shadows);
  for (const p of map.props) propArt(map, p, seed, art, trunkTiles);
  walls(map, art);
  return art;
}

function interiorShade(map: GridMap, out: Shade[]): void {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const i = y * map.width + x;
      if (map.surface[i] === SURFACE.Interior && map.tiles[i] !== TILE.Wall) out.push({ x, y, w: 1, h: 1, color: BLACK, alpha: FOG.interiorShade });
    }
  }
}

function solid(map: GridMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  const t = map.tiles[y * map.width + x];
  return t === TILE.Wall || t === TILE.Window || t === TILE.Door;
}

function tileIs(map: GridMap, x: number, y: number, t: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height && map.tiles[y * map.width + x] === t;
}

function walls(map: GridMap, art: MapArt): void {
  const { shadow, wallEdge: e } = VISUALS;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const i = y * map.width + x;
      const t = map.tiles[i];
      if (t === TILE.Window) {
        const vertical = solid(map, x, y - 1) && solid(map, x, y + 1);
        art.walls.push(stamp('window', x, y, { rot: vertical ? 90 : 0 }));
      }
      if (t !== TILE.Wall && t !== TILE.Window) {
        // Shadow cast by a wall above or to the left (light from the top-left).
        if (t !== TILE.Door && tileIs(map, x, y - 1, TILE.Wall)) art.shadows.push({ x, y, w: 1, h: shadow.wall, color: BLACK, alpha: shadow.alpha });
        if (t !== TILE.Door && tileIs(map, x - 1, y, TILE.Wall)) art.shadows.push({ x, y, w: shadow.wall, h: 1, color: BLACK, alpha: shadow.alpha });
        continue;
      }
      if (t !== TILE.Wall) continue;
      const b = map.buildingId[i];
      art.walls.push(stamp('wall', x, y, { tint: b >= 0 ? buildingArt(map.buildings[b].type).tint : NEUTRAL_WALL }));
      if (!solid(map, x, y - 1)) art.edges.push({ x, y, w: 1, h: e.light, color: WHITE, alpha: e.lightAlpha });
      if (!solid(map, x - 1, y)) art.edges.push({ x, y, w: e.light, h: 1, color: WHITE, alpha: e.lightAlpha });
      if (!solid(map, x, y + 1)) art.edges.push({ x, y: y + 1 - e.dark, w: 1, h: e.dark, color: BLACK, alpha: e.darkAlpha });
      if (!solid(map, x + 1, y)) art.edges.push({ x: x + 1 - e.dark, y, w: e.dark, h: 1, color: BLACK, alpha: e.darkAlpha });
    }
  }
}

function propArt(map: GridMap, p: MapProp, seed: number, art: MapArt, trunkTiles: ReadonlySet<number>): void {
  const h = (n: number, salt: number) => pick(p.x, p.y, seed, n, salt);
  if (p.kind === 'car') {
    const kind: ArtKind = p.w === 1 && p.h === 1 ? 'prop.compact' : PROP_ART.car.kinds[h(PROP_ART.car.kinds.length, 20)];
    const rot = carRotation(p, h(2, 21), trunkTiles, map.width);
    const state = unit(p.x, p.y, seed, 22) < WRECK_SHARE ? 'wrecked' : 'intact';
    art.props.push(stamp(kind, p.x, p.y, { w: p.w, h: p.h, rot, variant: h(5, 23), state }));
    shadowFor(art, p.x, p.y, p.w, p.h, 'bulky');
    return;
  }
  const b = map.buildingId[p.y * map.width + p.x];
  for (let y = p.y; y < p.y + p.h; y++) {
    for (let x = p.x; x < p.x + p.w; x++) {
      const kinds = p.kind === 'furniture' && b >= 0 ? buildingArt(map.buildings[b].type).furniture : PROP_ART[p.kind].kinds;
      const kind = kinds[pick(x, y, seed, kinds.length, 24)];
      const along = p.h > p.w || (p.w === 1 && p.h === 1 && (tileIs(map, x, y - 1, TILE.Cover) || tileIs(map, x, y + 1, TILE.Cover)));
      const rot = (kind === 'prop.jersey' || kind === 'prop.fence' || kind === 'prop.sandbags' ? (along ? 90 : 0) : kind === 'prop.compact' ? h(2, 25) * 180 : 0) as Stamp['rot'];
      art.props.push(stamp(kind, x, y, { rot, variant: pick(x, y, seed, 5, 26), state: kind === 'prop.compact' ? 'intact' : '' }));
      shadowFor(art, x, y, 1, 1, propHeight(kind));
    }
  }
}

/**
 * Car art faces up at rot 0 (rear at the bottom). Long cars lie along the street; when the car has a
 * searchable trunk the rear end is put on that tile, otherwise the direction is picked by hash.
 */
export function carRotation(p: MapProp, coin: number, trunkTiles: ReadonlySet<number>, mapW: number): Stamp['rot'] {
  if (p.w > p.h) {
    if (trunkTiles.has(p.y * mapW + p.x)) return 90; // rot 90: rear on the left
    if (trunkTiles.has(p.y * mapW + p.x + p.w - 1)) return 270;
    return coin ? 90 : 270;
  }
  if (p.h > p.w) {
    if (trunkTiles.has((p.y + p.h - 1) * mapW + p.x)) return 0;
    if (trunkTiles.has(p.y * mapW + p.x)) return 180;
    return coin ? 0 : 180;
  }
  return (coin * 180) as Stamp['rot'];
}

function shadowFor(art: MapArt, x: number, y: number, w: number, h: number, height: 'low' | 'bulky'): void {
  const off = VISUALS.shadow[height];
  const inset = 0.12;
  art.shadows.push({ x: x + inset + off, y: y + inset + off, w: w - inset * 2, h: h - inset * 2, color: BLACK, alpha: VISUALS.shadow.alpha });
}
