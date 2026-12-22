import Phaser from 'phaser';
import type { ContainerKind } from '../data/containers';
import type { Container } from '../sim/containers';
import { isAlive, type Unit } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

const KIND_COLOR: Record<ContainerKind, number> = {
  crate: PALETTE.containerAmmo,
  cabinet: PALETTE.container,
  medcabinet: PALETTE.containerMed,
  locker: PALETTE.containerAmmo,
  shelf: PALETTE.container,
  trunk: PALETTE.container,
  dumpster: PALETTE.container,
};

/**
 * Searchable containers (below the roofs, so they show once a building is entered) and the search
 * progress ring over soldiers who are searching. Reads sim state only.
 */
export class ContainerView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly progress: Phaser.GameObjects.Graphics;
  private key = '';

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.containers);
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
    const g = this.g;
    g.clear();
    for (const c of containers) {
      // Trunks and dumpsters are drawn by their prop; mark them with a small tab only.
      const outdoorProp = c.kind === 'trunk' || c.kind === 'dumpster';
      const px = c.x * T;
      const py = c.y * T;
      const searched = c.state === 'searched';
      if (outdoorProp) {
        g.fillStyle(searched ? PALETTE.containerSearched : PALETTE.searchProgress, searched ? 0.6 : 0.9);
        g.fillRect(px + T / 2 - 3, py + T / 2 - 3, 6, 6);
        continue;
      }
      g.fillStyle(0x000000, 0.35).fillRect(px + 4, py + 6, T - 8, T - 9);
      g.fillStyle(searched ? PALETTE.containerSearched : KIND_COLOR[c.kind]).fillRect(px + 4, py + 4, T - 8, T - 9);
      if (searched) {
        // Open and emptied: a dark gap across the lid.
        g.fillStyle(0x000000, 0.5).fillRect(px + 6, py + 6, T - 12, 3);
      } else {
        g.lineStyle(1, 0x000000, 0.45).lineBetween(px + 4, py + T / 2, px + T - 4, py + T / 2);
      }
    }
  }
}
