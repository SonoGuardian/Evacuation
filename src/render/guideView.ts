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
import { EFFECTS, marker } from '../data/visuals';
import { SIM_CONFIG } from '../data/sim';
import { MarkerPen } from './markerPen';

const THREAT = marker('reinforcement').color;
const GOAL = marker('order').color;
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
  private readonly pen: MarkerPen;
  private lastSeq = -1;
  private maxZombieId = -1;
  /** Where the last reinforcement group came from (map edge point, world px) and until which tick. */
  private reinforcement: { x: number; y: number; angle: number; until: number } | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.guide);
    this.pen = new MarkerPen(this.g);
  }

  /** Red-orange chevron at the map edge where a reinforcement group entered (TASK 9e). */
  private trackReinforcements(world: World): void {
    let newest = this.maxZombieId;
    for (const z of world.zombies) newest = Math.max(newest, z.id);
    for (const e of world.events) {
      if (e.seq <= this.lastSeq) continue;
      this.lastSeq = e.seq;
      if (e.type !== 'Reinforcements' || this.maxZombieId < 0) continue;
      const group = world.zombies.filter((z) => z.id > this.maxZombieId);
      if (group.length === 0) continue;
      const cx = group.reduce((n, z) => n + z.pos.x, 0) / group.length;
      const cy = group.reduce((n, z) => n + z.pos.y, 0) / group.length;
      const m = world.map;
      const d = [cx, m.width - cx, cy, m.height - cy];
      const side = d.indexOf(Math.min(...d));
      const T = tileToWorld({ x: 1, y: 0 }).x;
      const at = [{ x: 0.6, y: cy, a: 0 }, { x: m.width - 0.6, y: cy, a: Math.PI }, { x: cx, y: 0.6, a: Math.PI / 2 }, { x: cx, y: m.height - 0.6, a: -Math.PI / 2 }][side];
      this.reinforcement = { x: at.x * T, y: at.y * T, angle: at.a, until: world.tick + EFFECTS.reinforcementSeconds * SIM_CONFIG.ticksPerSecond };
    }
    this.maxZombieId = newest;
    if (this.reinforcement && world.tick > this.reinforcement.until) this.reinforcement = null;
  }

  draw(world: World, camera: CameraControl, view: ViewRequests, seen: ReadonlySet<number>, ghosts: ReadonlyMap<number, Ghost>): void {
    const g = this.g;
    g.clear();
    this.trackReinforcements(world);
    const cam = this.scene.cameras.main;
    const z = camera.zoom;
    this.pen.setZoom(z);
    const d = camera.pixelRatio; // insets and MARGIN are CSS px, camera coords game px
    const a = camera.screenToWorld(MARGIN * d, (view.insets.top + MARGIN) * d);
    const b = camera.screenToWorld(cam.width - MARGIN * d, cam.height - (view.insets.bottom + MARGIN) * d);
    const rect = { x0: a.x, y0: a.y, x1: b.x, y1: b.y };

    const goal = objectiveTarget(world);
    if (goal) this.arrow(edgeArrow(rect, tileToWorld(goal)), OBJECTIVE_SIZE / z, GOAL);
    const rf = this.reinforcement;
    if (rf) {
      const off = edgeArrow(rect, rf);
      if (off) this.arrow(off, THREAT_SIZE / z, THREAT);
      else this.pen.pointer(rf.x, rf.y, rf.angle, (THREAT_SIZE * 1.3) / z, THREAT);
    }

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
      this.arrow(arrow, THREAT_SIZE / z, THREAT);
      drawn++;
    }
    this.drawPings(view);
  }

  private arrow(at: ReturnType<typeof edgeArrow>, size: number, color: number): void {
    if (at) this.pen.pointer(at.x, at.y, at.angle, size, color);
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
