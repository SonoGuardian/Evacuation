import type Phaser from 'phaser';
import { RENDER_CONFIG } from '../render/config';
import { INSPECT } from '../data/visuals';
import { RENDER_DPR } from '../render/dpr';
import type { TilePos } from '../sim/types';
import type { InputContext } from './context';
import { cancelQueuedAt, devPlaceAt, orderAt } from './orders';
import { unitAt, unitsInRect } from './picking';
import { movedBeyond, pickRadius, screenToTile, screenToTileUnits } from './pointerUtil';

type Drag =
  | { kind: 'select'; sx: number; sy: number; boxing: boolean }
  | { kind: 'pan'; sx: number; sy: number; lastX: number; lastY: number; moved: boolean };

/**
 * Desktop scheme: left click / box select, right click = move (or focus fire on a zombie), right or middle drag = pan,
 * wheel = zoom. Produces the same Commands as touch via ./orders.
 */
export class MouseInput {
  private drag: Drag | null = null;
  /** Hovered tile, where the pointer is (game px) and for how long (ms), for the inspect card. */
  private hover: { tile: TilePos; x: number; y: number; ms: number } | null = null;

  constructor(private readonly ctx: InputContext) {}

  /** Hover for INSPECT.hoverMs on one tile opens the inspect card (desktop). */
  update(dtMs: number): void {
    const h = this.hover;
    if (!h || this.drag) return;
    const before = h.ms;
    h.ms += dtMs;
    if (before < INSPECT.hoverMs && h.ms >= INSPECT.hoverMs) this.inspect();
  }

  /** Show the card for the hovered tile now (I key). */
  inspect(): void {
    const h = this.hover;
    if (h) this.ctx.view.inspect = { tile: h.tile, cssX: h.x / RENDER_DPR, cssY: h.y / RENDER_DPR };
  }

  down(p: Phaser.Input.Pointer): void {
    this.ctx.view.inspect = null;
    if (this.hover) this.hover.ms = INSPECT.hoverMs; // no card again until the pointer moves to a new tile
    if (p.button === 0) {
      this.drag = { kind: 'select', sx: p.x, sy: p.y, boxing: false };
    } else {
      this.drag = { kind: 'pan', sx: p.x, sy: p.y, lastX: p.x, lastY: p.y, moved: false };
    }
  }

  move(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    this.ctx.selection.hover = d ? null : screenToTile(this.ctx, p.x, p.y);
    const tile = screenToTile(this.ctx, p.x, p.y);
    if (!this.hover || this.hover.tile.x !== tile.x || this.hover.tile.y !== tile.y) {
      this.hover = { tile, x: p.x, y: p.y, ms: 0 };
      this.ctx.view.inspect = null;
    }
    if (!d) return;
    if (d.kind === 'select') {
      if (!d.boxing && movedBeyond(d.sx, d.sy, p.x, p.y)) d.boxing = true;
      if (d.boxing) {
        const a = this.ctx.camera.screenToWorld(d.sx, d.sy);
        const b = this.ctx.camera.screenToWorld(p.x, p.y);
        this.ctx.selection.box = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
      }
    } else {
      if (!d.moved && movedBeyond(d.sx, d.sy, p.x, p.y)) d.moved = true;
      if (d.moved) this.ctx.camera.panByScreen(p.x - d.lastX, p.y - d.lastY);
      d.lastX = p.x;
      d.lastY = p.y;
    }
  }

  up(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    const shift = isShift(p);
    if (d.kind === 'select') {
      this.ctx.selection.box = null;
      if (d.boxing) this.finishBox(d.sx, d.sy, p.x, p.y, shift);
      else this.click(p.x, p.y, shift);
    } else if (!d.moved && p.button === 2) {
      orderAt(this.ctx, p.x, p.y, 0.5);
    }
  }

  wheel(p: Phaser.Input.Pointer, deltaY: number): void {
    const step = RENDER_CONFIG.wheelZoomStep;
    this.ctx.camera.zoomAt(deltaY > 0 ? 1 / step : step, p.x, p.y);
  }

  private click(sx: number, sy: number, shift: boolean): void {
    if (devPlaceAt(this.ctx, sx, sy)) return;
    if (cancelQueuedAt(this.ctx, sx, sy, 0.5)) return;
    const { controller, selection } = this.ctx;
    const unit = unitAt(controller.world.units, screenToTileUnits(this.ctx, sx, sy), pickRadius(this.ctx, 0.5));
    if (unit) {
      if (shift) selection.toggle(unit.id);
      else selection.set([unit.id]);
    } else if (!shift) {
      selection.clear();
    }
  }

  private finishBox(x0: number, y0: number, x1: number, y1: number, shift: boolean): void {
    const a = screenToTileUnits(this.ctx, x0, y0);
    const b = screenToTileUnits(this.ctx, x1, y1);
    const ids = unitsInRect(this.ctx.controller.world.units, a, b).map((u) => u.id);
    if (shift) this.ctx.selection.add(ids);
    else this.ctx.selection.set(ids);
  }
}

function isShift(p: Phaser.Input.Pointer): boolean {
  const e = p.event as MouseEvent | undefined;
  return !!e && 'shiftKey' in e && e.shiftKey;
}
