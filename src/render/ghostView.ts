import Phaser from 'phaser';
import { t } from '../i18n/en';
import type { World } from '../sim/world';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import type { Ghost } from './ghosts';
import { PALETTE, ZOMBIE_STYLES } from './palette';
import { LAYER } from './art/layers';
import { MarkerPen } from './markerPen';

const T = RENDER_CONFIG.tileSize;

/** Draws "last seen" ghosts: dashed outline with a "?" (above the fog, below units). */
export class GhostView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly marks: Phaser.GameObjects.Text[] = [];

  private readonly pen: MarkerPen;

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.ghosts);
    this.pen = new MarkerPen(this.g);
  }

  draw(world: World, ghosts: ReadonlyMap<number, Ghost>, cssZoom: number): void {
    const g = this.g;
    g.clear();
    const pen = this.pen.setZoom(cssZoom);
    let i = 0;
    for (const ghost of ghosts.values()) {
      const z = world.zombies.find((zz) => zz.id === ghost.zombieId);
      const r = (z ? ZOMBIE_STYLES[z.type].radius : 0.3) * T;
      const p = tileToWorld(ghost.pos);
      pen.ring(p.x, p.y, r, PALETTE.ghost, 1.5, 0.75, 8);
      this.mark(i++).setPosition(p.x, p.y).setScale(pen.px * pen.k).setVisible(true);
    }
    for (; i < this.marks.length; i++) this.marks[i].setVisible(false);
  }

  private mark(i: number): Phaser.GameObjects.Text {
    let m = this.marks[i];
    if (!m) {
      m = this.scene.add
        .text(0, 0, t.intel.ghostMark, { fontFamily: 'system-ui, sans-serif', fontSize: '13px', fontStyle: 'bold', color: PALETTE.ghostText, stroke: '#0c0d0e', strokeThickness: 3 })
        .setOrigin(0.5)
        .setResolution(3)
        .setDepth(LAYER.ghosts);
      this.marks[i] = m;
    }
    return m;
  }
}
