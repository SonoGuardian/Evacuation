import type { Blueprint } from '../data/buildings';
import { type BlueprintGrid, type Side, blueprintVariants, entrancesOf, isBuildingCell, isThroughBuilding } from './blueprints';
import { type GridMap, type MapProp, SURFACE, TILE, type TileType } from './map';
import type { Rect } from './mapgen';
import type { Rng } from './rng';

const TILE_OF: Record<string, TileType> = { wall: TILE.Wall, floor: TILE.Floor, door: TILE.Door, window: TILE.Window, cover: TILE.Cover };

/**
 * Put one of `blueprints` on the lot: a random orientation that fits with a 1-tile margin,
 * preferring one with an entrance facing a street (or walkway), pushed against that side.
 * Returns the building's footprint, or null if nothing fits.
 */
export function placeBuilding(map: GridMap, rng: Rng, lot: Rect, blueprints: readonly Blueprint[]): Rect | null {
  const streetSides = sidesOnStreet(map, lot);
  const options: { bp: Blueprint; g: BlueprintGrid; side: Side | null }[] = [];
  for (const bp of blueprints) {
    for (const g of blueprintVariants(bp)) {
      if (g.w > lot.w - 2 || g.h > lot.h - 2) continue;
      const facing = entrancesOf(g).map((e) => e.side).filter((s) => streetSides.has(s));
      options.push({ bp, g, side: facing.length > 0 ? facing[rng.int(0, facing.length - 1)] : null });
    }
  }
  if (options.length === 0) return null;
  const good = options.filter((o) => o.side !== null);
  const pool = good.length > 0 ? good : options;
  const { bp, g, side } = pool[rng.int(0, pool.length - 1)];
  const minX = lot.x + 1;
  const maxX = lot.x + lot.w - 1 - g.w;
  const minY = lot.y + 1;
  const maxY = lot.y + lot.h - 1 - g.h;
  const x = side === 'W' ? minX : side === 'E' ? maxX : rng.int(minX, maxX);
  const y = side === 'N' ? minY : side === 'S' ? maxY : rng.int(minY, maxY);
  stamp(map, bp, g, x, y);
  return { x, y, w: g.w, h: g.h };
}

/** Sides of the lot that border a street or walkway (the tile just outside is street-class). */
function sidesOnStreet(map: GridMap, lot: Rect): Set<Side> {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < map.width && y < map.height && map.streetClass[y * map.width + x] !== 0;
  const mx = lot.x + Math.floor(lot.w / 2);
  const my = lot.y + Math.floor(lot.h / 2);
  const out = new Set<Side>();
  if (at(mx, lot.y - 1)) out.add('N');
  if (at(mx, lot.y + lot.h)) out.add('S');
  if (at(lot.x - 1, my)) out.add('W');
  if (at(lot.x + lot.w, my)) out.add('E');
  return out;
}

function stamp(map: GridMap, bp: Blueprint, g: BlueprintGrid, ox: number, oy: number): void {
  const id = map.buildingCount++;
  const carCover = bp.tags.includes('parking');
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const spec = g.cells[y * g.w + x];
      if (spec.tile === 'outside') continue;
      const mx = ox + x;
      const my = oy + y;
      const i = my * map.width + mx;
      map.tiles[i] = TILE_OF[spec.tile];
      map.doorOpen[i] = 0;
      if (spec.tile === 'cover') map.props.push(prop(spec.outside ? 'pump' : carCover ? 'car' : 'furniture', mx, my));
      if (!isBuildingCell(spec)) continue;
      map.buildingId[i] = id;
      map.surface[i] = SURFACE.Interior;
      if (spec.marker) map.markers.push({ kind: spec.marker, x: mx, y: my, buildingId: id });
    }
  }
  map.buildings.push({
    id,
    type: bp.id,
    sizeClass: bp.sizeClass,
    x: ox,
    y: oy,
    w: g.w,
    h: g.h,
    roof: bp.roof,
    through: isThroughBuilding(g),
    lootTable: bp.lootTable,
  });
}

function prop(kind: MapProp['kind'], x: number, y: number): MapProp {
  return { kind, x, y, w: 1, h: 1 };
}
