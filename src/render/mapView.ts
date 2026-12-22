import Phaser from 'phaser';
import { type GridMap, SURFACE, TILE, getSurface, getTile } from '../sim/map';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';

const T = RENDER_CONFIG.tileSize;

/** Draws the static map once. Doors and windows (state, above roofs) are DoorView's job. */
export function drawMap(scene: Phaser.Scene, map: GridMap): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.setDepth(0);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) drawGround(g, map, x, y);
  }
  drawStreetMarks(g, map);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) drawStructure(g, map, x, y);
  }
  for (const p of map.props) {
    const x = p.x * T;
    const y = p.y * T;
    if (p.kind === 'car') drawCar(g, x, y, p.w * T, p.h * T);
    else if (p.kind === 'furniture') drawFurniture(g, x, y);
    else if (p.kind === 'tree') drawTree(g, x, y);
    else if (p.kind === 'rubble') drawRubble(g, x, y, p.x * 7 + p.y * 13);
    else if (p.kind === 'dumpster') drawDumpster(g, x, y);
    else drawBarrier(g, x, y);
  }
  return g;
}

function drawGround(g: Phaser.GameObjects.Graphics, map: GridMap, x: number, y: number): void {
  const s = getSurface(map, x, y);
  const px = x * T;
  const py = y * T;
  if (s === SURFACE.Street) {
    g.fillStyle(PALETTE.street).fillRect(px, py, T, T);
  } else if (s === SURFACE.Sidewalk) {
    g.fillStyle(PALETTE.sidewalk).fillRect(px, py, T, T);
    g.lineStyle(1, PALETTE.sidewalkEdge).strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
  } else {
    g.fillStyle(PALETTE.interior).fillRect(px, py, T, T);
    g.lineStyle(1, PALETTE.interiorGrid).strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
  }
}

/** Faint dashed center lines on long street runs. */
function drawStreetMarks(g: Phaser.GameObjects.Graphics, map: GridMap): void {
  g.fillStyle(PALETTE.streetMark);
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 0; x < map.width; x++) {
      const vertical = isStreet(map, x, y - 1) && isStreet(map, x, y + 1) && isStreet(map, x - 1, y) && isStreet(map, x + 1, y);
      if (!vertical || !isStreet(map, x, y)) continue;
      if ((x + y) % 2 === 0) g.fillRect(x * T + T / 2 - 1, y * T + 6, 2, T - 12);
    }
  }
}

function isStreet(map: GridMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  return getSurface(map, x, y) === SURFACE.Street;
}

function drawStructure(g: Phaser.GameObjects.Graphics, map: GridMap, x: number, y: number): void {
  const t = getTile(map, x, y);
  const px = x * T;
  const py = y * T;
  if (t === TILE.Wall) {
    // Solid wall mass; a dark edge only where the wall meets open ground, so buildings read as one shape.
    g.fillStyle(PALETTE.wallTop).fillRect(px, py, T, T);
    g.fillStyle(PALETTE.wall);
    const e = 3;
    if (getTile(map, x, y - 1) !== TILE.Wall) g.fillRect(px, py, T, e);
    if (getTile(map, x, y + 1) !== TILE.Wall) g.fillRect(px, py + T - e, T, e);
    if (getTile(map, x - 1, y) !== TILE.Wall) g.fillRect(px, py, e, T);
    if (getTile(map, x + 1, y) !== TILE.Wall) g.fillRect(px + T - e, py, e, T);
  } else if (t === TILE.Door) {
    // Threshold only; the door leaf (open/closed) is drawn by DoorView, above the roofs.
    g.fillStyle(PALETTE.doorFrame).fillRect(px, py, T, T);
  }
}

function drawCar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  const pad = 3;
  g.fillStyle(PALETTE.carShade).fillRoundedRect(x + pad, y + pad + 2, w - pad * 2, h - pad * 2, 6);
  g.fillStyle(PALETTE.car).fillRoundedRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 6);
  // Windshield / rear window as two dark bands across the long axis.
  g.fillStyle(PALETTE.carGlass);
  if (w > h) {
    g.fillRect(x + w * 0.3, y + pad + 4, 5, h - pad * 2 - 8);
    g.fillRect(x + w * 0.68, y + pad + 4, 4, h - pad * 2 - 8);
  } else {
    g.fillRect(x + pad + 4, y + h * 0.3, w - pad * 2 - 8, 5);
    g.fillRect(x + pad + 4, y + h * 0.68, w - pad * 2 - 8, 4);
  }
}

function drawBarrier(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(PALETTE.barrierShade).fillRect(x + 5, y + 8, T - 10, T - 12);
  g.fillStyle(PALETTE.barrier).fillRect(x + 5, y + 5, T - 10, T - 12);
}

function drawDumpster(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(PALETTE.dumpsterLid).fillRect(x + 2, y + 6, T - 4, T - 8);
  g.fillStyle(PALETTE.dumpster).fillRect(x + 2, y + 3, T - 4, T - 9);
}

function drawFurniture(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(PALETTE.furnitureShade).fillRect(x + 3, y + 5, T - 6, T - 7);
  g.fillStyle(PALETTE.furniture).fillRect(x + 3, y + 3, T - 6, T - 8);
}

function drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(PALETTE.treeShade).fillCircle(x + T / 2 + 1, y + T / 2 + 2, T * 0.42);
  g.fillStyle(PALETTE.tree).fillCircle(x + T / 2, y + T / 2, T * 0.4);
}

/** Broken concrete: two or three slabs, varied by position so rubble fields don't repeat. */
function drawRubble(g: Phaser.GameObjects.Graphics, x: number, y: number, v: number): void {
  g.fillStyle(PALETTE.barrierShade).fillRect(x + 3 + (v % 4), y + 6, T / 2, T / 3);
  g.fillStyle(PALETTE.barrier).fillRect(x + T / 3, y + 3 + (v % 5), T / 2, T / 3);
  if (v % 2 === 0) g.fillStyle(PALETTE.barrierShade).fillRect(x + 5, y + T / 2 + 3, T / 3, T / 4);
}
