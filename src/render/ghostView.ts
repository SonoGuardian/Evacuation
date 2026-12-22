import Phaser from 'phaser';
import { t } from '../i18n/en';
import type { World } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import type { Ghost } from './ghosts';
import { PALETTE, ZOMBIE_STYLES } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/** Draws "last seen" ghosts: dashed outline with a "?" (above the fog, below units). */
export class GhostView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly marks: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.ghosts);
  }

  draw(world: World, ghosts: ReadonlyMap<number, Ghost>): void {
    const g = this.g;
    g.clear();
    let i = 0;
    for (const ghost of ghosts.values()) {
      const z = world.zombies.find((zz) => zz.id === ghost.zombieId);
      const r = (z ? ZOMBIE_STYLES[z.type].radius : 0.3) * T;
      const p = tileToWorld(ghost.pos);
      g.lineStyle(1.5, PALETTE.ghost, 0.7);
      const dashes = 10;
      for (let k = 0; k < dashes; k += 1) {
        const a0 = (k / dashes) * Math.PI * 2;
        g.beginPath();
        g.arc(p.x, p.y, r, a0, a0 + Math.PI / dashes);
        g.strokePath();
      }
      this.mark(i++).setPosition(p.x, p.y).setVisible(true);
    }
    for (; i < this.marks.length; i++) this.marks[i].setVisible(false);
  }

  private mark(i: number): Phaser.GameObjects.Text {
    let m = this.marks[i];
    if (!m) {
      m = this.scene.add
        .text(0, 0, t.intel.ghostMark, { fontFamily: 'system-ui, sans-serif', fontSize: '13px', color: PALETTE.ghostText })
        .setOrigin(0.5)
        .setResolution(3)
        .setDepth(LAYER.ghosts);
      this.marks[i] = m;
    }
    return m;
  }
}
