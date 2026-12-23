import Phaser from 'phaser';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import type { ShelterView } from '../../ui/base/shelterView';
import { hatchRect, worldSize } from './geometry';
import { bakeLayer, paintHatch, paintRuins, paintSky, paintUnderground } from './surfaceRenderer';
import { SP } from './shelterPalette';

/**
 * Surface and underground backdrop (TASK 14b/14d): baked sky, two ruins strips that drift a few
 * pixels (parallax), soil/rock/shaft, the hatch with its night lamp, and weather (fog / rain).
 */
const DRIFT = 6;
const RAIN_STREAKS = 26;

export class SurfaceLayer {
  private readonly sky: Phaser.GameObjects.Image;
  private readonly far: Phaser.GameObjects.Image;
  private readonly near: Phaser.GameObjects.Image;
  private readonly ground: Phaser.GameObjects.Image;
  private readonly hatch: Phaser.GameObjects.Image;
  private readonly lamp: Phaser.GameObjects.Arc;
  private readonly weather: Phaser.GameObjects.Graphics;
  private readonly flag: Phaser.GameObjects.Graphics;
  private sig = '';
  private t = 0;
  private view: ShelterView | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
  ) {
    const img = () => scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0);
    this.sky = img();
    this.far = img();
    this.near = img();
    this.ground = img();
    this.hatch = img();
    this.flag = scene.add.graphics();
    this.weather = scene.add.graphics();
    const h = hatchRect();
    this.lamp = scene.add.circle(h.x + h.w + 6, h.y - 4, 3, Phaser.Display.Color.HexStringToColor(SP.hatchLamp).color, 1).setVisible(false);
    parent.add([this.sky, this.far, this.near, this.flag, this.ground, this.hatch, this.lamp, this.weather]);
  }

  /** Rebake when the size/time changes (`view` given); animate drift, rain, fog, flag and lamp. */
  update(delta: number, animate: boolean, view?: ShelterView, res = 1): void {
    if (view) this.rebake(view, res);
    const v = this.view;
    if (!v) return;
    this.t += animate ? delta : 0;
    const s = this.t / 1000;
    this.far.x = -DRIFT + Math.sin(s / 9) * DRIFT * 0.5;
    this.near.x = -DRIFT + Math.sin(s / 6) * DRIFT;
    const night = v.surface.time === 'night';
    this.lamp.setVisible(night && (!animate || Math.floor(s * 1.2) % 2 === 0));
    this.drawFlag(s, animate);
    this.drawWeather(v, s, animate);
  }

  private rebake(view: ShelterView, res: number): void {
    const size = worldSize(view);
    const sig = `${size.w}x${size.h}:${view.surface.time}:${res}`;
    this.view = view;
    if (sig === this.sig) return;
    this.sig = sig;
    const seed = 1234;
    const put = (img: Phaser.GameObjects.Image, key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
      const k = `shelter-${key}:${sig}`;
      if (!this.scene.textures.exists(k)) this.scene.textures.addCanvas(k, bakeLayer(w, h, res, paint));
      img.setTexture(k).setDisplaySize(w, h);
    };
    put(this.sky, 'sky', size.w, SHELTER_GEOM.surfaceH, (c) => paintSky(c, size.w, view.surface.time));
    put(this.far, 'far', size.w + DRIFT * 2, SHELTER_GEOM.surfaceH, (c) => paintRuins(c, size.w + DRIFT * 2, 0, seed));
    put(this.near, 'near', size.w + DRIFT * 2, SHELTER_GEOM.surfaceH, (c) => paintRuins(c, size.w + DRIFT * 2, 1, seed + 1));
    put(this.ground, 'ground', size.w, size.h, (c) => paintUnderground(c, view, seed));
    put(this.hatch, 'hatch', size.w, SHELTER_GEOM.surfaceH + 4, (c) => paintHatch(c));
  }

  private drawFlag(s: number, animate: boolean): void {
    const g = this.flag;
    g.clear();
    const v = this.view;
    if (!v) return;
    const x = worldSize(v).w - 60;
    const top = SHELTER_GEOM.surfaceH - 64;
    g.fillStyle(0x4b4339, 1).fillRect(x, top, 3, 62);
    const sway = animate ? Math.sin(s * 2.2) * 4 : 0;
    g.fillStyle(0x5b6146, 1);
    g.fillTriangle(x + 3, top + 2, x + 3, top + 18, x + 26 + sway, top + 10 + sway * 0.4);
  }

  private drawWeather(v: ShelterView, s: number, animate: boolean): void {
    const g = this.weather;
    g.clear();
    const w = worldSize(v).w;
    const H = SHELTER_GEOM.surfaceH;
    if (v.surface.weather === 'fog') {
      for (let i = 0; i < 3; i++) {
        const x = ((i * w) / 3 + (animate ? s * 6 * (i + 1) : 0)) % (w + 120) - 60;
        g.fillStyle(0xb8bec2, 0.12).fillEllipse(x, H - 30 - i * 18, 180, 34);
      }
    } else if (v.surface.weather === 'rain') {
      g.lineStyle(1, 0x9aa6ad, 0.45);
      for (let i = 0; i < RAIN_STREAKS; i++) {
        const x = (i * 37.3) % w;
        const y = ((i * 53.7 + (animate ? s * 260 : 0)) % H) - 10;
        g.lineBetween(x, y, x - 3, y + 10);
      }
    }
    if (v.surface.time !== 'day') g.fillStyle(0x05070c, v.surface.time === 'night' ? 0.3 : 0.12).fillRect(0, 0, w, H);
  }
}
