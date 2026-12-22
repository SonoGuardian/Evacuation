import Phaser from 'phaser';
import { LOD } from '../data/visuals';
import { type Zombie, isAlive } from '../sim/unit';
import { LAYER } from './art/layers';
import type { ArtLibrary } from './art/library';
import { PROCEDURAL_UNIT_ART, type UnitArt } from './art/unitArt';
import { zombieBadge } from './art/zombieBadge';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { markerStyle } from './displayPrefs';
import { ZOMBIE_STYLES } from './palette';

const T = RENDER_CONFIG.tileSize;

/**
 * Zombies the squad can see, with a state badge (sleeping, wandering, chasing, investigating) at a
 * fixed screen size above each body. The dead leave a dark stain with a cross. Bodies come from UnitArt.
 */
export class ZombieView {
  private readonly bodies: Phaser.GameObjects.Graphics;
  private readonly corpses: Phaser.GameObjects.Graphics;
  private readonly badges: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly lib: ArtLibrary,
    private readonly art: UnitArt = PROCEDURAL_UNIT_ART,
  ) {
    this.corpses = scene.add.graphics().setDepth(LAYER.stains);
    this.bodies = scene.add.graphics().setDepth(LAYER.units);
  }

  draw(zombies: readonly Zombie[], visible: ReadonlySet<number>, hitFlash: ReadonlySet<number>, cssZoom: number): void {
    this.bodies.clear();
    this.corpses.clear();
    const ms = markerStyle();
    const size = (LOD.poiIconPx * ms.scale) / cssZoom;
    let b = 0;
    for (const z of zombies) {
      const p = tileToWorld(z.pos);
      const r = ZOMBIE_STYLES[z.type].radius * T * ms.scale;
      const spot = { x: p.x, y: p.y, r, outline: ms.outline };
      if (!isAlive(z)) {
        this.art.zombieDead(this.corpses, z, spot);
        continue;
      }
      if (!visible.has(z.id)) continue;
      this.art.zombie(this.bodies, z, spot, hitFlash.has(z.id));
      const badge = zombieBadge(z);
      if (!badge) continue;
      const img = (this.badges[b] ??= this.scene.add.image(0, 0, this.lib.key(badge)).setDepth(LAYER.badges));
      img.setTexture(this.lib.key(badge)).setDisplaySize(size, size).setPosition(p.x + r * 0.7, p.y - r - size * 0.35).setVisible(true);
      b++;
    }
    for (; b < this.badges.length; b++) this.badges[b].setVisible(false);
  }
}
