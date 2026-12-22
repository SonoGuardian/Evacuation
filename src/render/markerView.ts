import Phaser from 'phaser';
import type { FormationId } from '../data/formations';
import type { Command } from '../sim/commands';
import { planGroupMove } from '../sim/formation';
import type { TilePos } from '../sim/types';
import { type Unit, isAlive } from '../sim/unit';
import { type World, findZombie } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

export interface BoxRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Order markers (active paths, queued orders, focus targets) and the selection box. */
export class MarkerView {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.overlays);
  }

  draw(
    world: World,
    pending: readonly Command[],
    selected: ReadonlySet<number>,
    box: BoxRect | null,
    visibleZombies: ReadonlySet<number>,
    preview: { tile: TilePos; formation: FormationId } | null = null,
  ): void {
    const g = this.g;
    g.clear();
    const queued = queuedTargets(world, pending);
    for (const u of world.units) {
      if (!isAlive(u)) continue;
      const alpha = selected.has(u.id) ? 0.85 : 0.4;
      const q = queued.get(u.id);
      if (q !== undefined) {
        if (q) this.drawQueued(u, q, alpha);
      } else if (u.moveTarget) {
        this.drawPath(u, alpha);
      }
    }
    this.drawFocus(world, pending, selected, visibleZombies);
    if (preview && preview.formation !== 'free' && selected.size >= 2) this.drawGhostSlots(world, selected, preview);
    if (box) {
      const x = Math.min(box.x1, box.x2);
      const y = Math.min(box.y1, box.y2);
      const w = Math.abs(box.x2 - box.x1);
      const h = Math.abs(box.y2 - box.y1);
      g.fillStyle(PALETTE.boxFill, 0.08).fillRect(x, y, w, h);
      g.lineStyle(1.5, PALETTE.boxFill, 0.7).strokeRect(x, y, w, h);
    }
  }

  /** Brackets around focus targets of selected soldiers (red), and queued focus orders (amber). */
  private drawFocus(
    world: World,
    pending: readonly Command[],
    selected: ReadonlySet<number>,
    visible: ReadonlySet<number>,
  ): void {
    const active = new Set<number>();
    for (const u of world.units) {
      if (isAlive(u) && selected.has(u.id) && u.focusTargetId !== null) active.add(u.focusTargetId);
    }
    const queued = new Set<number>();
    for (const cmd of pending) if (cmd.type === 'FocusFire') queued.add(cmd.targetId);
    for (const id of queued) if (visible.has(id)) this.brackets(world, id, PALETTE.queuedLine);
    for (const id of active) if (!queued.has(id) && visible.has(id)) this.brackets(world, id, PALETTE.focus);
  }

  private brackets(world: World, zombieId: number, color: number): void {
    const z = findZombie(world, zombieId);
    if (!z || !isAlive(z)) return;
    const p = tileToWorld(z.pos);
    const s = T * 0.5;
    const k = T * 0.18;
    const g = this.g;
    g.lineStyle(2, color, 0.95);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = p.x + sx * s;
      const cy = p.y + sy * s;
      g.lineBetween(cx, cy, cx - sx * k, cy);
      g.lineBetween(cx, cy, cx, cy - sy * k);
    }
  }

  private drawPath(u: Unit, alpha: number): void {
    const g = this.g;
    g.lineStyle(2, PALETTE.orderLine, alpha);
    g.beginPath();
    const start = tileToWorld(u.pos);
    g.moveTo(start.x, start.y);
    for (const p of u.path) g.lineTo((p.x + 0.5) * T, (p.y + 0.5) * T);
    g.strokePath();
    if (u.moveTarget) this.targetMarker(u.moveTarget, PALETTE.orderLine, alpha);
  }

  /** Queued orders: straight amber line to the clicked tile plus a cross marker. */
  private drawQueued(u: Unit, target: TilePos, alpha: number): void {
    const g = this.g;
    const a = tileToWorld(u.pos);
    const bx = (target.x + 0.5) * T;
    const by = (target.y + 0.5) * T;
    dashedLine(g, a.x, a.y, bx, by, PALETTE.queuedLine, Math.max(alpha, 0.6));
    this.targetMarker(target, PALETTE.queuedLine, Math.max(alpha, 0.6));
    const s = T * 0.22;
    g.lineStyle(2, PALETTE.queuedLine, Math.max(alpha, 0.6));
    g.lineBetween(bx - s, by - s, bx + s, by + s);
    g.lineBetween(bx - s, by + s, bx + s, by - s);
  }

  /** Desktop hover preview: faint circles where each selected soldier would stand. */
  private drawGhostSlots(
    world: World,
    selected: ReadonlySet<number>,
    preview: { tile: TilePos; formation: FormationId },
  ): void {
    const plan = planGroupMove(world, [...selected], preview.tile, preview.formation);
    if (plan.size < 2) return;
    this.g.lineStyle(1.5, PALETTE.orderLine, 0.35);
    for (const tile of plan.values()) this.g.strokeCircle((tile.x + 0.5) * T, (tile.y + 0.5) * T, T * 0.3);
  }

  private targetMarker(tile: TilePos, color: number, alpha: number): void {
    const cx = (tile.x + 0.5) * T;
    const cy = (tile.y + 0.5) * T;
    this.g.lineStyle(2, color, alpha).strokeCircle(cx, cy, T * 0.3);
  }
}

/**
 * Last queued order per unit wins. `null` = queued Hold (no marker, hides current path).
 * Queued moves show each unit's real destination (formation slot or spread spot), using the
 * formation that will be active when the move applies.
 */
function queuedTargets(world: World, pending: readonly Command[]): Map<number, TilePos | null> {
  const map = new Map<number, TilePos | null>();
  let formation = world.formation;
  for (const cmd of pending) {
    if (cmd.type === 'SetFormation') formation = cmd.formation;
    if (cmd.type === 'HoldPosition') for (const id of cmd.unitIds) map.set(id, null);
    if (cmd.type !== 'MoveTo') continue;
    const plan = planGroupMove(world, cmd.unitIds, cmd.target, formation);
    for (const id of cmd.unitIds) map.set(id, plan.get(id) ?? cmd.target);
  }
  return map;
}

function dashedLine(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: number,
  alpha: number,
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return;
  const dash = 8;
  const gap = 6;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  g.lineStyle(2, color, alpha);
  for (let d = 0; d < len; d += dash + gap) {
    const e = Math.min(d + dash, len);
    g.lineBetween(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
  }
}
