import Phaser from 'phaser';
import type { FormationId } from '../data/formations';
import type { Command } from '../sim/commands';
import { planGroupMove } from '../sim/formation';
import type { TilePos } from '../sim/types';
import { type Unit, isAlive } from '../sim/unit';
import { type World, findZombie } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { MARKER_COLORS, marker } from '../data/visuals';
import { MarkerPen } from './markerPen';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

export interface BoxRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const ORDER = marker('order').color;
const QUEUED = marker('queued').color;
const FOCUS = marker('focus').color;
const FORMATION = marker('formation').color;

/**
 * Order markers in the marker language (TASK 9e): active path = solid amber line to a chevron;
 * queued order = dashed amber line and dashed chevron; focus = white crosshair brackets (amber while
 * queued); formation preview = faint amber outlines. Plus the selection box.
 */
export class MarkerView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pen: MarkerPen;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.overlays);
    this.pen = new MarkerPen(this.g);
  }

  draw(
    world: World,
    pending: readonly Command[],
    selected: ReadonlySet<number>,
    box: BoxRect | null,
    visibleZombies: ReadonlySet<number>,
    preview: { tile: TilePos; formation: FormationId } | null = null,
    zoom = 1,
  ): void {
    const g = this.g;
    g.clear();
    this.pen.setZoom(zoom);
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
      g.fillStyle(MARKER_COLORS.white, 0.08).fillRect(x, y, w, h);
      g.lineStyle(1.5 * this.pen.px, MARKER_COLORS.white, 0.7).strokeRect(x, y, w, h);
    }
  }

  /** Brackets around focus targets of selected soldiers (white), and queued focus orders (amber). */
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
    for (const id of queued) if (visible.has(id)) this.brackets(world, id, QUEUED);
    for (const id of active) if (!queued.has(id) && visible.has(id)) this.brackets(world, id, FOCUS);
  }

  private brackets(world: World, zombieId: number, color: number): void {
    const z = findZombie(world, zombieId);
    if (!z || !isAlive(z)) return;
    const p = tileToWorld(z.pos);
    this.pen.bracket(p.x, p.y, T * 0.55 * Math.min(this.pen.k, 1.3), color, 0.95);
  }

  private drawPath(u: Unit, alpha: number): void {
    const start = tileToWorld(u.pos);
    const pts = [start, ...u.path.map((p) => ({ x: (p.x + 0.5) * T, y: (p.y + 0.5) * T }))];
    if (pts.length > 1) this.pen.line(pts, ORDER, 1.5, alpha);
    if (u.moveTarget) this.pen.chevron((u.moveTarget.x + 0.5) * T, (u.moveTarget.y + 0.5) * T, ORDER, alpha);
  }

  /** Queued orders: dashed amber line to the destination and a dashed chevron. */
  private drawQueued(u: Unit, target: TilePos, alpha: number): void {
    const a = tileToWorld(u.pos);
    const b = { x: (target.x + 0.5) * T, y: (target.y + 0.5) * T };
    const al = Math.max(alpha, 0.6);
    this.pen.line([a, b], QUEUED, 1.5, al, 5);
    this.pen.chevron(b.x, b.y, QUEUED, al, true);
  }

  /** Desktop hover preview: faint outlines where each selected soldier would stand. */
  private drawGhostSlots(
    world: World,
    selected: ReadonlySet<number>,
    preview: { tile: TilePos; formation: FormationId },
  ): void {
    const plan = planGroupMove(world, [...selected], preview.tile, preview.formation);
    if (plan.size < 2) return;
    this.g.lineStyle(1.5 * this.pen.px, FORMATION, 0.4);
    for (const tile of plan.values()) this.g.strokeCircle((tile.x + 0.5) * T, (tile.y + 0.5) * T, T * 0.3);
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
