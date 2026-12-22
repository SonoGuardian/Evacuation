import Phaser from 'phaser';
import { LOD } from '../data/visuals';
import { type Zombie, isAlive } from '../sim/unit';
import { LAYER } from './art/layers';
import type { ArtLibrary } from './art/library';
import { zombieBadge } from './art/zombieBadge';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { markerStyle } from './displayPrefs';
import { ZOMBIE_STYLES } from './palette';

const T = RENDER_CONFIG.tileSize;

/**
 * State badges above visible zombies (sleeping, wandering, chasing, investigating) at a fixed screen
 * size. Bodies and corpses are sprites in UnitBodyView.
 */
export class ZombieView {
  private readonly badges: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly lib: ArtLibrary,
  ) {}

  draw(zombies: readonly Zombie[], visible: ReadonlySet<number>, cssZoom: number): void {
    const ms = markerStyle();
    const size = (LOD.poiIconPx * ms.scale) / cssZoom;
    let b = 0;
    for (const z of zombies) {
      if (!isAlive(z) || !visible.has(z.id)) continue;
      const badge = zombieBadge(z);
      if (!badge) continue;
      const p = tileToWorld(z.pos);
      const r = ZOMBIE_STYLES[z.type].radius * T * ms.scale;
      const img = (this.badges[b] ??= this.scene.add.image(0, 0, this.lib.key(badge)).setDepth(LAYER.badges));
      img.setTexture(this.lib.key(badge)).setDisplaySize(size, size).setPosition(p.x + r * 0.7, p.y - r - size * 0.35).setVisible(true);
      b++;
    }
    for (; b < this.badges.length; b++) this.badges[b].setVisible(false);
  }
}
