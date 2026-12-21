/** Integer tile coordinate. */
export interface TilePos {
  x: number;
  y: number;
}

/** Continuous position in tile units. Tile (x, y) has its center at (x + 0.5, y + 0.5). */
export interface Vec2 {
  x: number;
  y: number;
}

export function tileCenter(t: TilePos): Vec2 {
  return { x: t.x + 0.5, y: t.y + 0.5 };
}

export function tileOf(p: Vec2): TilePos {
  return { x: Math.floor(p.x), y: Math.floor(p.y) };
}

export function sameTile(a: TilePos, b: TilePos): boolean {
  return a.x === b.x && a.y === b.y;
}
