import Phaser from 'phaser';
import type { GridMap } from '../sim/map';
import { CAMERA } from '../data/camera';
import { RENDER_CONFIG } from './config';
import { RENDER_DPR } from './dpr';

/**
 * Pan/zoom for the main camera, with our own screen<->world math so results never depend
 * on a stale camera matrix. World coordinates here are pixels; see coords.ts for tiles.
 */
export class CameraControl {
  constructor(
    private readonly cam: Phaser.Cameras.Scene2D.Camera,
    private readonly map: GridMap,
    /** Game pixels per CSS pixel (see dpr.ts). Screen coordinates passed in are game pixels. */
    private readonly dpr = RENDER_DPR,
  ) {}

  /** Zoom in CSS pixels per world pixel (what the player sees; RENDER_CONFIG limits use this). */
  get zoom(): number {
    return this.cam.zoom / this.dpr;
  }

  private get mapW(): number {
    return this.map.width * RENDER_CONFIG.tileSize;
  }

  private get mapH(): number {
    return this.map.height * RENDER_CONFIG.tileSize;
  }

  /** Furthest zoom-out: the render minimum, or tighter when CAMERA.maxZoomOutTiles limits the view. */
  private minZoom(): number {
    const tiles = CAMERA.maxZoomOutTiles;
    const min = RENDER_CONFIG.minZoom * this.dpr;
    if (tiles === null) return min;
    return Math.max(min, maxZoomOutZoom(this.cam.width, tiles));
  }

  /** Visible world rectangle in pixels. */
  visibleRect(): { x: number; y: number; w: number; h: number } {
    const c = this.cam;
    const tl = this.screenToWorld(c.x, c.y);
    return { x: tl.x, y: tl.y, w: c.width / c.zoom, h: c.height / c.zoom };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const c = this.cam;
    return {
      x: c.scrollX + c.width / 2 + (sx - c.x - c.width / 2) / c.zoom,
      y: c.scrollY + c.height / 2 + (sy - c.y - c.height / 2) / c.zoom,
    };
  }

  panByScreen(dx: number, dy: number): void {
    this.cam.scrollX -= dx / this.cam.zoom;
    this.cam.scrollY -= dy / this.cam.zoom;
    this.clamp();
  }

  /** Game pixels per CSS pixel. */
  get pixelRatio(): number {
    return this.dpr;
  }

  /** Zoom by `factor`, keeping the world point under (sx, sy) fixed on screen. */
  zoomAt(factor: number, sx: number, sy: number): void {
    this.setZoomAt(this.cam.zoom * factor, sx, sy);
  }

  setZoomAt(zoom: number, sx: number, sy: number): void {
    const c = this.cam;
    const anchor = this.screenToWorld(sx, sy);
    c.zoom = Phaser.Math.Clamp(zoom, this.minZoom(), RENDER_CONFIG.maxZoom * this.dpr);
    c.scrollX = anchor.x - (sx - c.x - c.width / 2) / c.zoom - c.width / 2;
    c.scrollY = anchor.y - (sy - c.y - c.height / 2) / c.zoom - c.height / 2;
    this.clamp();
  }

  /**
   * Starting view: fit the whole map if tiles stay readable, otherwise (phones in portrait)
   * use a readable zoom and center on `focus` (world px), usually the squad.
   */
  fit(focus: { x: number; y: number }): void {
    const c = this.cam;
    const fitZoom = Math.min(c.width / this.mapW, c.height / this.mapH) * RENDER_CONFIG.fitMargin;
    const readable = (RENDER_CONFIG.minStartTilePx / RENDER_CONFIG.tileSize) * this.dpr;
    c.zoom = Phaser.Math.Clamp(Math.max(fitZoom, readable), this.minZoom(), RENDER_CONFIG.maxZoom * this.dpr);
    const center = fitZoom >= readable ? { x: this.mapW / 2, y: this.mapH / 2 } : focus;
    c.scrollX = center.x - c.width / 2;
    c.scrollY = center.y - c.height / 2;
    this.clampToEdges();
  }

  /** Like clamp(), but keeps the map edge at the screen edge when the map is larger than the view. */
  private clampToEdges(): void {
    const c = this.cam;
    const halfW = c.width / 2 / c.zoom;
    const halfH = c.height / 2 / c.zoom;
    let cx = c.scrollX + c.width / 2;
    let cy = c.scrollY + c.height / 2;
    if (this.mapW > halfW * 2) cx = Phaser.Math.Clamp(cx, halfW, this.mapW - halfW);
    if (this.mapH > halfH * 2) cy = Phaser.Math.Clamp(cy, halfH, this.mapH - halfH);
    c.scrollX = cx - c.width / 2;
    c.scrollY = cy - c.height / 2;
  }

  /** Center the view on a world-pixel point (keeps zoom). */
  centerOn(p: { x: number; y: number }): void {
    const c = this.cam;
    c.scrollX = p.x - c.width / 2;
    c.scrollY = p.y - c.height / 2;
    this.clamp();
  }

  /** Keep the view center inside the map so the player can't lose it. */
  clamp(): void {
    const c = this.cam;
    const cx = Phaser.Math.Clamp(c.scrollX + c.width / 2, 0, this.mapW);
    const cy = Phaser.Math.Clamp(c.scrollY + c.height / 2, 0, this.mapH);
    c.scrollX = cx - c.width / 2;
    c.scrollY = cy - c.height / 2;
  }
}

/** Zoom at which `tiles` tiles fill a screen `screenWidth` px wide (the camera limit hook). */
export function maxZoomOutZoom(screenWidth: number, tiles: number): number {
  return screenWidth / (tiles * RENDER_CONFIG.tileSize);
}
