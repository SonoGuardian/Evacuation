import { carriedCount, hintCenter } from '../sim/objective';
import Phaser from 'phaser';
import { HUD } from '../data/hud';
import type { ViewRequests } from '../input/viewRequests';
import { type Vec2, tileCenter } from '../sim/types';
import { isAlive } from '../sim/unit';
import type { World } from '../sim/world';
import type { CameraControl } from './camera';
import { tileToWorld } from './coords';
import { DISPLAY_PREFS } from './displayPrefs';
import { edgeArrow } from './edgeMath';
import type { Ghost } from './ghosts';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

/** Screen-pixel sizes (divided by zoom when drawn in world space). */
const MARGIN = 22;
const OBJECTIVE_SIZE = 15;
const THREAT_SIZE = 11;

interface Ping {
  x: number;
  y: number;
  start: number;
}

/**
 * Guidance drawn over the map: edge arrows toward the objective and toward known zombies near the
 * squad when they are off screen, and a short ping where a move order was given. Reads only.
 */
export class GuideView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pings: Ping[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.guide);
  }

  draw(world: World, camera: CameraControl, view: ViewRequests, seen: ReadonlySet<number>, ghosts: ReadonlyMap<number, Ghost>): void {
    const g = this.g;
    g.clear();
    const cam = this.scene.cameras.main;
    const z = camera.zoom;
    const d = camera.pixelRatio; // insets and MARGIN are CSS px, camera coords game px
    const a = camera.screenToWorld(MARGIN * d, (view.insets.top + MARGIN) * d);
    const b = camera.screenToWorld(cam.width - MARGIN * d, cam.height - (view.insets.bottom + MARGIN) * d);
    const rect = { x0: a.x, y0: a.y, x1: b.x, y1: b.y };

    const goal = objectiveTarget(world);
    if (goal) this.arrow(edgeArrow(rect, tileToWorld(goal)), OBJECTIVE_SIZE / z, PALETTE.queuedLine);

    const squad = world.units.filter(isAlive);
    const known: Vec2[] = [];
    for (const zb of world.zombies) if (isAlive(zb) && seen.has(zb.id)) known.push(zb.pos);
    for (const gh of ghosts.values()) known.push(gh.pos);
    const near = known
      .map((p) => ({ p, d: Math.min(...squad.map((u) => Math.hypot(u.pos.x - p.x, u.pos.y - p.y))) }))
      .filter((x) => x.d <= HUD.threatArrowTiles)
      .sort((x, y) => x.d - y.d);
    let drawn = 0;
    for (const { p } of near) {
      if (drawn >= HUD.maxThreatArrows) break;
      const arrow = edgeArrow(rect, tileToWorld(p));
      if (!arrow) continue;
      this.arrow(arrow, THREAT_SIZE / z, PALETTE.focus);
      drawn++;
    }
    this.drawPings(view);
  }

  private arrow(at: ReturnType<typeof edgeArrow>, size: number, color: number): void {
    if (!at) return;
    const g = this.g;
    const { x, y, angle } = at;
    const pt = (r: number, da: number) => ({ x: x + Math.cos(angle + da) * r, y: y + Math.sin(angle + da) * r });
    const tip = pt(size, 0);
    const l = pt(size * 0.9, 2.5);
    const r = pt(size * 0.9, -2.5);
    g.fillStyle(PALETTE.background, 0.7).fillCircle(x, y, size * 1.05);
    g.fillStyle(color, 0.95).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    g.lineStyle(size * 0.14, PALETTE.background, 0.9).strokeTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
  }

  private drawPings(view: ViewRequests): void {
    const now = this.scene.time.now;
    if (view.ping) {
      const p = tileToWorld(tileCenter(view.ping));
      this.pings.push({ ...p, start: now });
      view.ping = null;
    }
    const life = HUD.pingSeconds * 1000;
    while (this.pings.length && now - this.pings[0].start > life) this.pings.shift();
    const T = tileToWorld({ x: 1, y: 0 }).x;
    for (const p of this.pings) {
      const k = (now - p.start) / life;
      const r = DISPLAY_PREFS.reduceMotion ? T * 0.5 : T * (0.25 + 0.55 * k);
      this.g.lineStyle(2, PALETTE.selection, 0.9 * (1 - k)).strokeCircle(p.x, p.y, r);
    }
  }
}

/**
 * Where the squad should head: an item still needed (its hint circle while only hinted), then the
 * zone (its hint while hinted). Null for clear.
 */
export function objectiveTarget(world: World): Vec2 | null {
  const o = world.objective;
  if (carriedCount(o) < o.need) {
    const next = o.items.find((i) => i.carriedBy === null);
    if (next) return next.hint ? hintCenter(next.pos, next.hint) : next.pos;
  }
  if (!o.zone) return null;
  const c = tileCenter(o.zone);
  return o.zoneHint ? hintCenter(c, o.zoneHint) : c;
}
