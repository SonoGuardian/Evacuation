import Phaser from 'phaser';
import { CONTAINER_ART } from '../data/art/props';
import type { GridMap } from '../sim/map';
import type { ArtLibrary } from './art/library';
import type { Container } from '../sim/containers';
import { isAlive, type Unit } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/**
 * Searchable containers (TASK 9d), below the roofs so they show once a building is entered, and the
 * search progress ring over soldiers who are searching. Each container is an image with two states:
 * unsearched (bright rim + warm corner mark) and searched (open, dimmed). Trunks and dumpsters are
 * overlays on their car / dumpster prop. Reads sim state only.
 */
export class ContainerView {
  private readonly progress: Phaser.GameObjects.Graphics;
  private readonly images = new Map<number, Phaser.GameObjects.Image>();
  private key = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GridMap,
    private readonly lib: ArtLibrary,
  ) {
    this.progress = scene.add.graphics().setDepth(LAYER.overlays);
  }

  draw(containers: readonly Container[], units: readonly Unit[], searchSeconds: (c: Container) => number): void {
    const key = containers.map((c) => (c.state === 'searched' ? 1 : 0)).join('');
    if (key !== this.key) {
      this.key = key;
      this.drawContainers(containers);
    }
    const p = this.progress;
    p.clear();
    for (const u of units) {
      const s = u.search;
      if (!s || s.approaching || !isAlive(u)) continue;
      const c = containers[s.containerId];
      if (!c) continue;
      const total = searchSeconds(c);
      const done = Math.min(1, Math.max(0, 1 - s.left / total));
      const x = u.pos.x * T;
      const y = u.pos.y * T - T * 0.75;
      p.lineStyle(3, 0x000000, 0.5).strokeCircle(x, y, 6);
      p.lineStyle(3, PALETTE.searchProgress, 1);
      p.beginPath();
      p.arc(x, y, 6, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
      p.strokePath();
    }
  }

  private drawContainers(containers: readonly Container[]): void {
    for (const c of containers) {
      const state = c.state === 'searched' ? 'searched' : 'unsearched';
      const key = this.lib.key(CONTAINER_ART[c.kind], 0, state);
      let img = this.images.get(c.id);
      if (!img) {
        img = this.scene.add.image((c.x + 0.5) * T, (c.y + 0.5) * T, key).setDisplaySize(T, T).setDepth(LAYER.containers);
        if (c.kind === 'trunk') img.setAngle(trunkAngle(this.map, c.x, c.y));
        this.images.set(c.id, img);
      } else img.setTexture(key);
    }
  }
}

/** The trunk overlay (art: trunk at the bottom) faces the outer end of its car tile (see carRotation). */
export function trunkAngle(map: GridMap, x: number, y: number): number {
  const car = map.props.find((p) => p.kind === 'car' && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  if (!car || (car.w === 1 && car.h === 1)) return 0;
  if (car.h > car.w) return y > car.y ? 0 : 180;
  return x > car.x ? 270 : 90;
}
