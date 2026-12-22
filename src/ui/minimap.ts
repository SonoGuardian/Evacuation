import { DISPLAY_PREFS } from '../render/displayPrefs';
import { openLegend } from './sheets/legendSheet';
import { t } from '../i18n/en';
import type { ViewRequests } from '../input/viewRequests';
import { roleColor } from '../render/palette';
import type { SimController } from '../sim/controller';
import { TILE } from '../sim/map';
import { hintCenter } from '../sim/objective';
import { tileCenter } from '../sim/types';
import { isAlive } from '../sim/unit';
import { uiButton } from './components/button';
import { cssColor, el } from './dom';

const COLORS = {
  ground: '#2a2f33',
  street: '#22262a',
  wall: '#5c6268',
  door: '#8a7350',
  interior: '#34302b',
  container: '#c8b27a',
  zone: '#c8cfa8',
  view: 'rgba(212, 215, 207, 0.55)',
};

/** Narrow screens start with the map collapsed. */
const PHONE_WIDTH = 700;

/**
 * Minimap (TASK 8f): explored ground, walls and doors as remembered, containers of entered
 * buildings, the squad, objective hints / known spots, the extraction zone (or its hint) and the
 * camera's view. Tap or click to move the view there; "Jump to squad" centers on the squad.
 * Reads sim state and the renderer's fog memory only.
 */
export class Minimap {
  readonly root = el('div', 'minimap');
  private readonly canvas = el('canvas', 'minimap-canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  private cell = 3;
  private collapsed = window.innerWidth < PHONE_WIDTH;
  private frame = 0;
  private readonly toggle;

  constructor(
    private readonly controller: SimController,
    private readonly view: ViewRequests,
  ) {
    this.ctx = this.canvas.getContext('2d');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', t.minimap.label);
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = this.canvas.getBoundingClientRect();
      const map = this.controller.world.map;
      const x = ((e.clientX - r.left) / r.width) * map.width;
      const y = ((e.clientY - r.top) / r.height) * map.height;
      this.view.centerOn = { x, y };
    });
    this.toggle = uiButton({ label: '', icon: 'map', variant: 'icon', dropFocus: true, onPress: () => this.setCollapsed(!this.collapsed) });
    const jump = uiButton({ label: t.minimap.jumpToSquad, icon: 'soldier', variant: 'icon', dropFocus: true, onPress: () => this.jumpToSquad() });
    jump.setLabel(t.minimap.jumpToSquad);
    const bar = el('div', 'minimap-bar');
    const legend = uiButton({ label: t.art.legend.button, icon: 'legend', variant: 'icon', dropFocus: true, onPress: () => openLegend() });
    legend.setLabel(t.art.legend.button);
    bar.append(legend.el, this.toggle.el, jump.el);
    this.root.append(bar, this.canvas);
    this.setCollapsed(this.collapsed);
  }

  private setCollapsed(c: boolean): void {
    this.collapsed = c;
    this.canvas.classList.toggle('hidden', c);
    this.toggle.setLabel(c ? t.minimap.show : t.minimap.hide);
    this.toggle.el.setAttribute('aria-expanded', String(!c));
    this.frame = 0;
  }

  /** Living soldiers' centre (selected ones are not special here: the whole squad). */
  private jumpToSquad(): void {
    const alive = this.controller.world.units.filter(isAlive);
    if (alive.length === 0) return;
    this.view.centerOn = {
      x: alive.reduce((s, u) => s + u.pos.x, 0) / alive.length,
      y: alive.reduce((s, u) => s + u.pos.y, 0) / alive.length,
    };
  }

  /** Called every HUD frame; redraws about 6 times a second. */
  update(): void {
    if (this.collapsed || !this.ctx || this.frame++ % 10 !== 0) return;
    this.draw(this.ctx);
  }

  private draw(g: CanvasRenderingContext2D): void {
    const w = this.controller.world;
    const { map } = w;
    const memory = this.view.memory;
    const maxW = window.innerWidth < PHONE_WIDTH ? 132 : 200;
    this.cell = Math.max(1.5, Math.min(4, maxW / map.width));
    const c = this.cell;
    const W = Math.round(map.width * c);
    const H = Math.round(map.height * c);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    g.clearRect(0, 0, W, H);
    const seen = memory?.seen;
    const visited = new Set(w.visitedBuildings);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const i = y * map.width + x;
        if (!seen || !seen[i]) continue;
        const tile = map.tiles[i];
        const b = map.buildingId[i];
        let color = map.streetClass[i] ? COLORS.street : COLORS.ground;
        if (tile === TILE.Wall || tile === TILE.Window) color = COLORS.wall;
        else if (tile === TILE.Door) color = COLORS.door;
        else if (b >= 0) color = visited.has(b) ? COLORS.interior : COLORS.wall;
        g.fillStyle = color;
        g.fillRect(x * c, y * c, Math.ceil(c), Math.ceil(c));
      }
    }
    // Containers: in entered buildings, or outdoors where seen. Searched ones are not shown.
    g.fillStyle = COLORS.container;
    for (const k of w.containers) {
      if (k.state !== 'closed') continue;
      const i = k.y * map.width + k.x;
      if (k.buildingId >= 0 ? !visited.has(k.buildingId) : !seen?.[i]) continue;
      g.fillRect(k.x * c + c * 0.2, k.y * c + c * 0.2, Math.max(1.5, c * 0.6), Math.max(1.5, c * 0.6));
    }
    this.drawObjective(g);
    for (const u of w.units) {
      if (!isAlive(u)) continue;
      g.fillStyle = cssColor(DISPLAY_PREFS.squadColor);
      g.beginPath();
      g.arc(u.pos.x * c, u.pos.y * c, Math.max(2, c * 0.9), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = cssColor(roleColor(u.roleId));
      g.beginPath();
      g.arc(u.pos.x * c, u.pos.y * c, Math.max(1, c * 0.45), 0, Math.PI * 2);
      g.fill();
    }
    const v = this.view.cameraTiles;
    g.strokeStyle = COLORS.view;
    g.lineWidth = 1;
    g.strokeRect(v.x * c + 0.5, v.y * c + 0.5, v.w * c, v.h * c);
  }

  private drawObjective(g: CanvasRenderingContext2D): void {
    const o = this.controller.world.objective;
    const c = this.cell;
    g.strokeStyle = COLORS.zone;
    g.lineWidth = 1.5;
    const ring = (x: number, y: number, r: number, dashed: boolean) => {
      g.setLineDash(dashed ? [3, 3] : []);
      g.beginPath();
      g.arc(x * c, y * c, Math.max(2, r * c), 0, Math.PI * 2);
      g.stroke();
    };
    if (o.zone) {
      const z = tileCenter(o.zone);
      if (o.zoneHint) {
        const h = hintCenter(z, o.zoneHint);
        ring(h.x, h.y, o.zoneHint.radius, true);
      } else ring(z.x, z.y, o.radius, false);
    }
    for (const item of o.items) {
      if (item.carriedBy !== null) continue;
      if (item.hint) {
        const h = hintCenter(item.pos, item.hint);
        ring(h.x, h.y, item.hint.radius, true);
      } else {
        g.setLineDash([]);
        g.fillStyle = COLORS.zone;
        g.fillRect(item.pos.x * c - 2, item.pos.y * c - 2, 4, 4);
      }
    }
    g.setLineDash([]);
  }
}
