import Phaser from 'phaser';
import { FOG } from '../data/visuals';
import type { GridMap } from '../sim/map';
import { LAYER } from './art/layers';
import { RENDER_CONFIG } from './config';
import { DISPLAY_PREFS } from './displayPrefs';
import { fogAlpha } from './fogMath';

const T = RENDER_CONFIG.tileSize;
const KEY = 'fog:mask';
/** Mask pixels per tile: the 1 px/tile mask is upscaled with smoothing into this (soft edges in any renderer). */
const UP = 4;

/**
 * Fog with memory (TASK 8d, smoothed in 9f): a 1-pixel-per-tile mask scaled up with bilinear
 * filtering, so fog edges are soft instead of tile steps. Never seen = ~92% dark, remembered = ~55%
 * (lighter in high contrast), visible = clear. Remembered tiles never show zombies (views only draw
 * zombies on visible tiles). Also draws the map border, so the edge reads against "outside".
 */
export class FogView {
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly img: Phaser.GameObjects.Image;
  private readonly data: ImageData;
  private readonly small: HTMLCanvasElement;
  private lastVisible: Uint8Array | null = null;
  private lastMemory = -1;
  private lastContrast = DISPLAY_PREFS.highContrast;

  constructor(scene: Phaser.Scene, map: GridMap) {
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.tex = scene.textures.createCanvas(KEY, map.width * UP, map.height * UP)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.small = document.createElement('canvas');
    this.small.width = map.width;
    this.small.height = map.height;
    this.data = this.small.getContext('2d')!.createImageData(map.width, map.height);
    const r = (FOG.color >> 16) & 255;
    const g = (FOG.color >> 8) & 255;
    const b = FOG.color & 255;
    for (let i = 0; i < map.width * map.height; i++) this.data.data.set([r, g, b, 255], i * 4);
    this.img = scene.add.image(0, 0, KEY).setOrigin(0, 0).setScale(T / UP).setDepth(LAYER.fog);
    scene.add
      .graphics()
      .setDepth(LAYER.fog + 0.1)
      .lineStyle(2, FOG.border, 0.8)
      .strokeRect(-1, -1, map.width * T + 2, map.height * T + 2);
  }

  draw(map: GridMap, visible: Uint8Array, seen: Uint8Array, memoryVersion: number): void {
    const hc = DISPLAY_PREFS.highContrast;
    if (this.lastVisible === visible && this.lastMemory === memoryVersion && this.lastContrast === hc) return;
    this.lastVisible = visible;
    this.lastMemory = memoryVersion;
    this.lastContrast = hc;
    const d = this.data.data;
    for (let i = 0; i < map.width * map.height; i++) d[i * 4 + 3] = fogAlpha(visible[i], seen[i], hc);
    this.small.getContext('2d')!.putImageData(this.data, 0, 0);
    const ctx = this.tex.getContext();
    ctx.clearRect(0, 0, this.tex.width, this.tex.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.small, 0, 0, this.tex.width, this.tex.height);
    this.tex.refresh();
  }

  destroy(): void {
    this.img.destroy();
  }
}
