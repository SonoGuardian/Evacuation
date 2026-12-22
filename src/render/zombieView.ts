import { markerStyle } from './displayPrefs';
import Phaser from 'phaser';
import { type Zombie, isAlive } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE, ZOMBIE_STYLES } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/** Zombies the squad can see: dull grey-green bodies (sleepers lie flat). The dead leave a dark stain with a cross. */
export class ZombieView {
  private readonly bodies: Phaser.GameObjects.Graphics;
  private readonly corpses: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.corpses = scene.add.graphics().setDepth(LAYER.stains);
    this.bodies = scene.add.graphics().setDepth(LAYER.units);
  }

  draw(zombies: readonly Zombie[], visible: ReadonlySet<number>, hitFlash: ReadonlySet<number> = new Set()): void {
    const g = this.bodies;
    const c = this.corpses;
    g.clear();
    c.clear();
    const ms = markerStyle();
    for (const z of zombies) {
      const p = tileToWorld(z.pos);
      const style = ZOMBIE_STYLES[z.type];
      const r = style.radius * T * ms.scale;
      if (!isAlive(z)) {
        c.fillStyle(PALETTE.deadMark, 0.75).fillEllipse(p.x, p.y + 2, r * 2.4, r * 1.6);
        c.lineStyle(2, style.dark, 0.9);
        c.lineBetween(p.x - r * 0.5, p.y - r * 0.5, p.x + r * 0.5, p.y + r * 0.5);
        c.lineBetween(p.x - r * 0.5, p.y + r * 0.5, p.x + r * 0.5, p.y - r * 0.5);
        continue;
      }
      if (!visible.has(z.id)) continue;
      if (z.idle === 'sleeping') {
        // Lying down: a flat, darker shape (8e). Wakes into the normal round body.
        g.fillStyle(0x000000, 0.3).fillEllipse(p.x + 1.5, p.y + 2.5, r * 2.3, r * 1.2);
        g.fillStyle(style.dark).fillEllipse(p.x, p.y, r * 2.3, r * 1.2);
        g.lineStyle(1.5, style.body, 0.8).strokeEllipse(p.x, p.y, r * 2.3, r * 1.2);
        continue;
      }
      g.fillStyle(0x000000, 0.35).fillCircle(p.x + 1.5, p.y + 2.5, r);
      g.fillStyle(style.body).fillCircle(p.x, p.y, r);
      g.lineStyle(ms.outline, ms.outline > 2 ? 0x000000 : style.dark).strokeCircle(p.x, p.y, r);
      g.fillStyle(style.dark).fillCircle(p.x, p.y, r * 0.35);
      if (hitFlash.has(z.id)) g.fillStyle(0xf4eee0, 0.55).fillCircle(p.x, p.y, r); // brief hit flash
    }
  }
}
