import Phaser from 'phaser';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import type { BadgeId, ShelterView } from '../../ui/base/shelterView';
import { RENDER_DPR } from '../dpr';
import { Ambient } from './ambient';
import { ShelterFx } from './fx';
import { cellRect, clampScroll, decayVelocity, fitScale, type FocusDir, hitTest, moveFocus, nudgeFor, scrollLimits, worldSize } from './geometry';
import { RoomLayer } from './roomLayer';
import { FALLBACK_ONLY, type ShelterArtSource } from './roomPainter';
import { SurfaceLayer } from './surfaceLayer';

export const SHELTER_SCENE_KEY = 'shelter';

/** What the shelter screen gives the scene. The scene only reads the view and reports taps. */
export interface ShelterSceneDeps {
  view(): ShelterView;
  /** Bumped whenever the view changed (the scene redraws then). */
  version(): number;
  /** Cell whose sheet is open (others dim, camera keeps it above the sheet). */
  selected(): string | null;
  /** DOM chrome above and below the canvas, css px. */
  insets(): { top: number; bottom: number };
  names(moduleId: string): string;
  animate(): boolean;
  art(): ShelterArtSource;
  onCell(cellId: string): void;
  onHatch(): void;
  onBadge(cellId: string, badge: BadgeId): void;
  /** Gets the scene's fx queue once it exists (for build/upgrade feedback and departure/return). */
  ready?(fx: ShelterFx): void;
}

export class ShelterScene extends Phaser.Scene {
  private deps!: ShelterSceneDeps;
  private world!: Phaser.GameObjects.Container;
  private rooms!: RoomLayer;
  private surface!: SurfaceLayer;
  private ambient!: Ambient;
  private fx!: ShelterFx;
  private scale_ = 1;
  private scroll = 0;
  private velocity = 0;
  private drag: { y: number; startY: number; startX: number; t: number; moved: boolean } | null = null;
  private seen = -1;
  private focus: string | null = null;
  private lastSelected: string | null = null;
  private artRef: ShelterArtSource = FALLBACK_ONLY;

  constructor() {
    super(SHELTER_SCENE_KEY);
  }

  init(deps: ShelterSceneDeps): void {
    this.deps = deps;
    this.seen = -1;
    this.scroll = Number.NEGATIVE_INFINITY;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0a0b0c');
    this.world = this.add.container(0, 0);
    this.artRef = this.deps.art();
    this.surface = new SurfaceLayer(this, this.world);
    this.rooms = new RoomLayer(this, this.world, this.artRef);
    this.ambient = new Ambient(this, this.world);
    this.fx = new ShelterFx(this, this.world, (id: string) => this.rooms.rootOf(id));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.scroll += dy * RENDER_DPR;
      this.velocity = 0;
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.scale.on('resize', () => (this.seen = -1));
    this.events.once('shutdown', () => {
      this.rooms.destroy();
      this.ambient.destroy();
      this.fx.destroy();
    });
    this.deps.ready?.(this.fx);
  }

  override update(_time: number, delta: number): void {
    const view = this.deps.view();
    const art = this.deps.art();
    if (art !== this.artRef) {
      this.artRef = art;
      this.rooms.setArt(art);
      this.seen = -1;
    }
    if (this.seen !== this.deps.version()) this.layout(view);
    const selected = this.deps.selected();
    if (selected !== this.lastSelected) {
      this.lastSelected = selected;
      const cell = view.cells.find((c) => c.cellId === selected);
      if (cell) this.scroll = nudgeFor(cellRect(cell.col, cell.row), this.scale_, this.scroll, this.scale.height, this.deps.insets().top * RENDER_DPR, SHELTER_GEOM.sheetShare);
    }
    if (!this.drag && this.velocity !== 0) {
      this.scroll -= this.velocity * delta;
      this.velocity = decayVelocity(this.velocity, delta);
    }
    this.applyScroll(view, selected !== null);
    const anim = this.deps.animate();
    this.rooms.highlight(selected, this.focus, anim ? (Math.sin(this.time.now / 160) + 1) / 2 : 0);
    this.ambient.update(view, delta, anim);
    this.surface.update(delta, anim);
    this.fx.setCells(view.cells, anim);
    this.fx.update(delta);
  }

  /** World scale, texture resolution and label size for the current canvas; redraws the cells. */
  private layout(view: ShelterView): void {
    this.seen = this.deps.version();
    const ins = this.deps.insets();
    const free = this.scale.height - (ins.top + ins.bottom) * RENDER_DPR;
    this.scale_ = fitScale(this.scale.width, free, RENDER_DPR, view);
    const res = this.scale_ > 1.05 ? 2 : this.scale_ > 0.55 ? 1.5 : 1;
    const fontWorld = Math.round((SHELTER_GEOM.labelCss * RENDER_DPR) / this.scale_);
    const size = worldSize(view);
    this.world.setScale(this.scale_);
    this.world.x = Math.round((this.scale.width - size.w * this.scale_) / 2);
    this.surface.update(0, false, view, res);
    this.rooms.update(view, fontWorld, res, (id) => this.deps.names(id));
    this.fx.setCells(view.cells, this.deps.animate());
    this.ambient.layout(view, fontWorld);
    if (!Number.isFinite(this.scroll)) this.scroll = scrollLimits(size.h * this.scale_, this.scale.height, ins.top * RENDER_DPR, ins.bottom * RENDER_DPR).min;
  }

  private applyScroll(view: ShelterView, locked: boolean): void {
    const ins = this.deps.insets();
    const lim = scrollLimits(worldSize(view).h * this.scale_, this.scale.height, ins.top * RENDER_DPR, ins.bottom * RENDER_DPR);
    // With a sheet open the room may sit above the normal limit (it was nudged up).
    const max = locked ? Math.max(lim.max, this.scroll) : lim.max;
    this.scroll = clampScroll(this.scroll, { min: lim.min, max });
    this.world.y = Math.round(-this.scroll);
  }

  private toWorld(p: Phaser.Input.Pointer): { x: number; y: number } {
    return { x: (p.x - this.world.x) / this.scale_, y: (p.y - this.world.y) / this.scale_ };
  }

  private onDown(p: Phaser.Input.Pointer): void {
    this.drag = { y: p.y, startY: p.y, startX: p.x, t: this.time.now, moved: false };
    this.velocity = 0;
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.drag || !p.isDown) return;
    const dy = p.y - this.drag.y;
    if (Math.abs(p.y - this.drag.startY) > SHELTER_GEOM.tapSlopCss * RENDER_DPR) this.drag.moved = true;
    const now = this.time.now;
    const dt = Math.max(1, now - this.drag.t);
    this.scroll -= dy;
    this.velocity = dy / dt;
    this.drag.y = p.y;
    this.drag.t = now;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved || Math.abs(p.x - d.startX) > SHELTER_GEOM.tapSlopCss * RENDER_DPR) return;
    this.velocity = 0;
    if (this.fx.skip() || this.fx.queue.blocking()) return;
    this.tapAt(this.toWorld(p));
  }

  private tapAt(w: { x: number; y: number }): void {
    const badge = this.rooms.badgeHits.find((b) => w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h);
    if (badge) return this.deps.onBadge(badge.cellId, badge.badge as BadgeId);
    const hit = hitTest(w.x, w.y, this.deps.view().cells);
    if (!hit) return;
    if (hit.kind === 'hatch') return this.deps.onHatch();
    this.focus = hit.cellId;
    this.fx.tapPulse(hit.cellId);
    this.deps.onCell(hit.cellId);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.deps.selected() !== null || document.querySelector('.ui-sheet-backdrop, .sheet-backdrop')) return;
    const dirs: Record<string, FocusDir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    const dir = dirs[e.key];
    const cells = this.deps.view().cells;
    if (dir) {
      this.focus = moveFocus(this.focus, dir, cells);
      const c = cells.find((x) => x.cellId === this.focus);
      if (c) this.scroll = nudgeFor(cellRect(c.col, c.row), this.scale_, this.scroll, this.scale.height, this.deps.insets().top * RENDER_DPR, this.deps.insets().bottom / Math.max(1, this.scale.height / RENDER_DPR));
      e.preventDefault();
    } else if (e.key === 'Enter' && this.focus) {
      this.deps.onCell(this.focus);
      e.preventDefault();
    }
  }
}
