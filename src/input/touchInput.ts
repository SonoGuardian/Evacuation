import type Phaser from 'phaser';
import { INSPECT } from '../data/visuals';
import { RENDER_DPR } from '../render/dpr';
import type { InputContext } from './context';
import { cancelQueuedAt, devPlaceAt, orderAt } from './orders';
import { unitAt } from './picking';
import { movedBeyond, pickRadius, screenToTile, screenToTileUnits } from './pointerUtil';

interface Point {
  x: number;
  y: number;
}

/**
 * Touch scheme: tap soldier = select, tap ground = move, tap zombie = focus fire, one-finger drag = pan,
 * two-finger pinch = zoom + pan. Produces the same Commands as the mouse via ./orders.
 */
export class TouchInput {
  private readonly touches = new Map<number, Point>();
  /** The single-finger press that may become a tap; null once it can't be one. */
  private tap: { id: number; sx: number; sy: number; t0: number; long: boolean } | null = null;

  constructor(private readonly ctx: InputContext) {}

  down(p: Phaser.Input.Pointer): void {
    this.ctx.view.inspect = null;
    this.touches.set(p.id, { x: p.x, y: p.y });
    this.tap = this.touches.size === 1 ? { id: p.id, sx: p.x, sy: p.y, t0: performance.now(), long: false } : null;
  }

  /**
   * A still press of INSPECT.longPressMs opens the inspect card instead of a tap. Measured in wall
   * time, not frame deltas, because slow phones clamp frame deltas and the press would feel longer.
   */
  update(): void {
    const tap = this.tap;
    if (!tap || tap.long) return;
    if (performance.now() - tap.t0 < INSPECT.longPressMs) return;
    tap.long = true;
    this.ctx.view.inspect = { tile: screenToTile(this.ctx, tap.sx, tap.sy), cssX: tap.sx / RENDER_DPR, cssY: tap.sy / RENDER_DPR };
  }

  move(p: Phaser.Input.Pointer): void {
    const prev = this.touches.get(p.id);
    if (!prev) return;
    if (this.touches.size >= 2) {
      this.pinch(p.id, { x: p.x, y: p.y });
      return;
    }
    if (this.tap && movedBeyond(this.tap.sx, this.tap.sy, p.x, p.y)) this.tap = null;
    if (!this.tap) this.ctx.camera.panByScreen(p.x - prev.x, p.y - prev.y);
    this.touches.set(p.id, { x: p.x, y: p.y });
  }

  up(p: Phaser.Input.Pointer): void {
    if (!this.touches.has(p.id)) return;
    if (this.tap && this.tap.id === p.id && !this.tap.long) this.handleTap(p.x, p.y);
    this.touches.delete(p.id);
    this.tap = null;
  }

  /** Zoom by the change in finger distance around the midpoint, and pan by the midpoint's movement. */
  private pinch(movedId: number, next: Point): void {
    const ids = [...this.touches.keys()].slice(0, 2);
    if (!ids.includes(movedId)) {
      this.touches.set(movedId, next);
      return;
    }
    const [a0, b0] = ids.map((id) => this.touches.get(id) as Point);
    this.touches.set(movedId, next);
    const [a1, b1] = ids.map((id) => this.touches.get(id) as Point);
    const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y);
    const d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
    const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
    const m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
    if (d0 > 0 && d1 > 0) this.ctx.camera.zoomAt(d1 / d0, m1.x, m1.y);
    this.ctx.camera.panByScreen(m1.x - m0.x, m1.y - m0.y);
  }

  private handleTap(sx: number, sy: number): void {
    if (devPlaceAt(this.ctx, sx, sy)) return;
    if (cancelQueuedAt(this.ctx, sx, sy, 0.6)) return;
    const { controller, selection } = this.ctx;
    const unit = unitAt(controller.world.units, screenToTileUnits(this.ctx, sx, sy), pickRadius(this.ctx, 0.6));
    if (unit) {
      // Tapping the only selected soldier deselects it; otherwise select just that soldier.
      if (selection.has(unit.id) && selection.selected.size === 1) selection.clear();
      else selection.set([unit.id]);
      return;
    }
    orderAt(this.ctx, sx, sy, 0.6);
  }
}
