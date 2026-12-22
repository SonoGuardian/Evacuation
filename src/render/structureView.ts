import Phaser from 'phaser';
import { type GridMap, TILE, getTile } from '../sim/map';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';

const T = RENDER_CONFIG.tileSize;

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Roofs and door/window state, drawn from sim state only.
 * A building's roof hides its interior until a soldier has entered it (world.visitedBuildings);
 * after that it stays off (the fog dims it when nobody looks). Doors and windows are drawn above the
 * roofs so entrances stay readable. Redrawn only when door states or visited buildings change.
 */
export class StructureView {
  private readonly roofs: Phaser.GameObjects.Graphics;
  private readonly openings: Phaser.GameObjects.Graphics;
  private readonly boxes: Box[] = [];
  private key = '';

  constructor(scene: Phaser.Scene, map: GridMap) {
    this.roofs = scene.add.graphics().setDepth(13);
    this.openings = scene.add.graphics().setDepth(14);
    for (let i = 0; i < map.width * map.height; i++) {
      const b = map.buildingId[i];
      if (b < 0) continue;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      const box = (this.boxes[b] ??= { x0: x, y0: y, x1: x, y1: y });
      box.x0 = Math.min(box.x0, x);
      box.y0 = Math.min(box.y0, y);
      box.x1 = Math.max(box.x1, x);
      box.y1 = Math.max(box.y1, y);
    }
  }

  /** `doors`: door states as the player last saw them (fog memory), same layout as map.doorOpen. */
  draw(map: GridMap, visited: readonly number[], doors: readonly number[]): void {
    const key = `${visited.join(',')}|${doors.reduce((n, v, i) => (v ? n + i : n), 0)}`;
    if (key === this.key) return;
    this.key = key;
    this.drawRoofs(map, visited);
    this.drawOpenings(map, doors);
  }

  private drawRoofs(map: GridMap, visited: readonly number[]): void {
    const g = this.roofs;
    g.clear();
    this.boxes.forEach((b, id) => {
      if (!b || visited.includes(id)) return;
      for (let y = b.y0; y <= b.y1; y++) {
        for (let x = b.x0; x <= b.x1; x++) {
          if (map.buildingId[y * map.width + x] !== id) continue;
          g.fillStyle(PALETTE.roof).fillRect(x * T, y * T, T, T);
        }
      }
      const w = (b.x1 - b.x0 + 1) * T;
      const h = (b.y1 - b.y0 + 1) * T;
      g.lineStyle(2, PALETTE.roofEdge).strokeRect(b.x0 * T + 1, b.y0 * T + 1, w - 2, h - 2);
      // Ridge line along the long axis.
      g.lineStyle(2, PALETTE.roofRidge);
      if (w >= h) g.lineBetween(b.x0 * T + 6, b.y0 * T + h / 2, b.x0 * T + w - 6, b.y0 * T + h / 2);
      else g.lineBetween(b.x0 * T + w / 2, b.y0 * T + 6, b.x0 * T + w / 2, b.y0 * T + h - 6);
    });
  }

  private drawOpenings(map: GridMap, doors: readonly number[]): void {
    const g = this.openings;
    g.clear();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = getTile(map, x, y);
        if (t !== TILE.Door && t !== TILE.Window) continue;
        const px = x * T;
        const py = y * T;
        // Orientation: the opening runs along the wall it sits in.
        const horizontal = isSolid(map, x - 1, y) || isSolid(map, x + 1, y);
        if (t === TILE.Window) {
          g.fillStyle(PALETTE.windowFrame).fillRect(px, py, T, T);
          g.fillStyle(PALETTE.window);
          if (horizontal) g.fillRect(px + 2, py + T / 2 - 2, T - 4, 4);
          else g.fillRect(px + T / 2 - 2, py + 2, 4, T - 4);
          continue;
        }
        const open = doors[y * map.width + x] === 1;
        g.fillStyle(PALETTE.doorFrame).fillRect(px, py, T, T);
        if (!open) {
          g.fillStyle(PALETTE.door).fillRect(px + 3, py + 3, T - 6, T - 6);
        } else {
          // Leaf swung against one jamb: a thin bar along the side, the gap dark.
          g.fillStyle(PALETTE.doorOpen).fillRect(px + 3, py + 3, T - 6, T - 6);
          g.fillStyle(PALETTE.door);
          if (horizontal) g.fillRect(px + 2, py + 2, 4, T - 4);
          else g.fillRect(px + 2, py + 2, T - 4, 4);
        }
      }
    }
  }
}

function isSolid(map: GridMap, x: number, y: number): boolean {
  const t = getTile(map, x, y);
  return t === TILE.Wall || t === TILE.Window;
}
