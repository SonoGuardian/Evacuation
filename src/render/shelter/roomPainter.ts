import type { ModuleId } from '../../data/modules';
import { SHELTER_GEOM, dressingProps, FLOOR_Y, roomProps, type PropDef } from '../../data/shelterRooms';
import { unit } from '../art/hash';
import { drawProp } from './propDrawers';
import { SP } from './shelterPalette';

/**
 * Bakes one room into a canvas (TASK 14c): backdrop, props, stock dressing, lamp light, state marks.
 * Text labels are drawn by the scene on top (readable size at any scale). Pure Canvas2D, so the same
 * code serves the scene, the art board and screenshots. An image pack can override any key (14g).
 */
export interface RoomSpec {
  state: 'core' | 'built' | 'empty' | 'locked';
  moduleId?: ModuleId;
  level?: number;
  fill?: number;
  /** Locked: the next cell to dig out (brighter). */
  next?: boolean;
  /** Rubble variant seed (deterministic per cell). */
  seed: number;
}

/** Optional image source for shelter keys; return true when it painted the key. */
export interface ShelterArtSource {
  paint(c: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number): boolean;
}

export const FALLBACK_ONLY: ShelterArtSource = { paint: () => false };

export function roomKey(s: RoomSpec): string {
  return `${s.state}:${s.moduleId ?? '-'}:${s.level ?? 0}:${s.fill ?? -1}:${s.next ? 1 : 0}:${s.state === 'locked' ? s.seed % 4 : 0}`;
}

const W = SHELTER_GEOM.cellW;
const H = SHELTER_GEOM.cellH;

export function paintRoom(c: CanvasRenderingContext2D, s: RoomSpec, art: ShelterArtSource = FALLBACK_ONLY): void {
  if (s.state === 'locked') return paintRubble(c, s, art);
  backdrop(c, art, s.state === 'empty' ? 'bare' : 'room');
  if (s.state === 'empty') return paintEmpty(c);
  if (!s.moduleId) return;
  const props = roomProps(s.moduleId, s.level ?? 1);
  for (const p of props.filter((q) => q.shape === 'rug')) prop(c, art, p);
  for (const p of props.filter((q) => q.shape !== 'rug' && q.shape !== 'lamp')) prop(c, art, p);
  for (const p of dressingProps(s.moduleId, s.fill ?? 0)) prop(c, art, p);
  for (const p of props.filter((q) => q.shape === 'lamp')) {
    glow(c, p.x + p.w / 2, p.y + p.h);
    prop(c, art, p);
  }
}

function prop(c: CanvasRenderingContext2D, art: ShelterArtSource, p: PropDef): void {
  if (!art.paint(c, p.key, p.x, p.y, p.w, p.h)) drawProp(c, p.shape, p.x, p.y, p.w, p.h);
}

function backdrop(c: CanvasRenderingContext2D, art: ShelterArtSource, variant: 'room' | 'bare'): void {
  if (art.paint(c, `shelter.backdrop.${variant}`, 0, 0, W, H)) return;
  c.fillStyle = variant === 'bare' ? SP.wallDark : SP.wall;
  c.fillRect(0, 0, W, H);
  // Concrete panel seams.
  c.strokeStyle = SP.wallLine;
  c.lineWidth = 1;
  for (let x = 48; x < W; x += 48) {
    c.beginPath();
    c.moveTo(x + 0.5, 10);
    c.lineTo(x + 0.5, FLOOR_Y);
    c.stroke();
  }
  c.fillStyle = SP.beam;
  c.fillRect(0, 0, W, 8);
  c.fillStyle = SP.floor;
  c.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  c.fillStyle = SP.floorEdge;
  c.fillRect(0, FLOOR_Y, W, 2);
}

function glow(c: CanvasRenderingContext2D, x: number, y: number): void {
  const g = c.createRadialGradient(x, y, 2, x, y + 30, 90);
  g.addColorStop(0, SP.lampGlow);
  g.addColorStop(1, 'rgba(255, 196, 120, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function paintEmpty(c: CanvasRenderingContext2D): void {
  c.strokeStyle = SP.emptyLine;
  c.setLineDash([6, 5]);
  c.lineWidth = 2;
  c.strokeRect(10, 14, W - 20, FLOOR_Y - 20);
  c.setLineDash([]);
  // The "+" marker; the scene writes "Build" under it.
  c.fillStyle = SP.emptyLine;
  c.fillRect(W / 2 - 2, 40, 4, 24);
  c.fillRect(W / 2 - 12, 50, 24, 4);
}

function paintRubble(c: CanvasRenderingContext2D, s: RoomSpec, art: ShelterArtSource): void {
  if (art.paint(c, `shelter.state.locked`, 0, 0, W, H)) return;
  c.fillStyle = SP.rock;
  c.fillRect(0, 0, W, H);
  // Irregular rubble polygons, deterministic per cell.
  for (let i = 0; i < 14; i++) {
    const r = (k: number) => unit(i, k, s.seed);
    const cx = r(1) * W;
    const cy = H * 0.35 + r(2) * H * 0.65;
    const rad = 10 + r(3) * 18;
    c.fillStyle = i % 3 === 0 ? SP.rubbleLight : SP.rubble;
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + r(4);
      const d = rad * (0.6 + r(5 + k) * 0.5);
      if (k === 0) c.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7);
      else c.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7);
    }
    c.closePath();
    c.fill();
  }
  if (!s.next) {
    c.fillStyle = SP.dim;
    c.fillRect(0, 0, W, H);
  }
}

/** A canvas holding a baked room at `res` pixels per world unit. */
export function bakeRoom(s: RoomSpec, res: number, art: ShelterArtSource = FALLBACK_ONLY): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(W * res);
  canvas.height = Math.ceil(H * res);
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  c.scale(res, res);
  paintRoom(c, s, art);
  return canvas;
}
