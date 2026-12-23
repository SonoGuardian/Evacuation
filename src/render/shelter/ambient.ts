import Phaser from 'phaser';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import type { ShelterView } from '../../ui/base/shelterView';
import { unit } from '../art/hash';
import { figureX, figureY, flicker, particleBudget } from './ambientMath';
import { cellRect, shaftRect } from './geometry';

/**
 * Ambient life (TASK 14d): anonymous figures, lamp flicker, dust/steam/sparks, the watchpost's
 * night glow and the elevator cab. Drawn with one Graphics object per frame (few draw calls).
 * With animation off everything holds a static frame.
 */
export class Ambient {
  private readonly g: Phaser.GameObjects.Graphics;
  private t = 0;
  private cab = 0;
  private cabTarget = 0;

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container) {
    this.g = scene.add.graphics();
    parent.add(this.g);
  }

  layout(_view: ShelterView, _font: number): void {
    // Nothing cached: positions come from the view each frame.
  }

  /** Move the elevator cab to a row (0 = surface). */
  cabTo(row: number): void {
    this.cabTarget = row;
  }

  update(view: ShelterView, delta: number, animate: boolean): void {
    if (animate) this.t += delta / 1000;
    const g = this.g;
    g.clear();
    const s = this.t;
    // Elevator cab glides towards its target row.
    const shaft = shaftRect(view);
    this.cab += animate ? (this.cabTarget - this.cab) * Math.min(1, delta / 400) : this.cabTarget - this.cab;
    const rowY = (r: number) => (r <= 0 ? shaft.y + 4 : cellRect(0, r - 1).y + SHELTER_GEOM.cellH - 40);
    const cy = rowY(Math.floor(this.cab)) + (rowY(Math.ceil(this.cab)) - rowY(Math.floor(this.cab))) * (this.cab % 1);
    g.fillStyle(0x6b6660, 1).fillRect(shaft.x + 7, cy, shaft.w - 14, 34);
    g.fillStyle(0x2a2622, 1).fillRect(shaft.x + 10, cy + 4, shaft.w - 20, 26);
    const budget = particleBudget(view);
    for (const c of view.cells) {
      const r = cellRect(c.col, c.row);
      const seed = c.col * 13 + c.row * 7;
      if (c.moduleId) {
        const f = flicker(seed, s, animate);
        if (f < 1) g.fillStyle(0x000000, 0.18).fillRect(r.x, r.y, r.w, r.h);
      }
      if (c.moduleId === 'watchpost' && view.surface.time === 'night') g.fillStyle(0x6fdc8c, 0.1 + (animate ? Math.sin(s * 1.5) * 0.04 : 0)).fillRect(r.x, r.y, r.w, r.h);
      const n = budget.get(c.cellId) ?? 0;
      for (let i = 0; i < n; i++) {
        const sparks = c.moduleId === 'workshop' && c.working && i >= n - 5;
        const steam = c.moduleId === 'pantry' && i >= n - 4 && (c.level ?? 0) >= 3;
        const phase = (s * (sparks ? 1.6 : 0.18) + unit(i, seed, 5)) % 1;
        if (sparks) {
          const x = r.x + r.w * 0.45 + (unit(i, 1, seed) - 0.5) * 18 * phase;
          const y = r.y + 78 - phase * 22 + phase * phase * 30;
          g.fillStyle(0xffc46a, animate ? 1 - phase : 0.6).fillRect(x, y, 2, 2);
        } else if (steam) {
          const x = r.x + 166 + Math.sin(phase * 6 + i) * 4;
          const y = r.y + 70 - phase * 40;
          g.fillStyle(0xd8d4c8, (1 - phase) * 0.18).fillCircle(x, y, 4 + phase * 6);
        } else {
          const x = r.x + 30 + unit(i, 3, seed) * (r.w - 60) + Math.sin(s + i) * 6;
          const y = r.y + 20 + ((unit(i, 4, seed) * 70 + (animate ? s * 4 : 0)) % 70);
          g.fillStyle(0xe8d8b8, 0.22).fillRect(x, y, 1.5, 1.5);
        }
      }
    }
    for (const f of view.figures) {
      const c = view.cells.find((x) => x.cellId === f.cellId);
      if (!c) continue;
      const r = cellRect(c.col, c.row);
      const x = r.x + figureX(f.activity, f.id, s, animate);
      const y = r.y + figureY(f.activity);
      const lying = f.activity === 'bunk' || f.activity === 'rest';
      // Capsule silhouettes in the squad uniform tone, with a dark rim so they read on the walls.
      g.fillStyle(0x0c0b0a, 0.9);
      if (lying) g.fillRoundedRect(x - 13, y - 7, 26, 9, 4);
      else {
        g.fillRoundedRect(x - 5, y - 23, 10, 24, 4);
        g.fillCircle(x, y - 27, 5);
      }
      g.fillStyle(0x9a9a82, 1);
      if (lying) g.fillRoundedRect(x - 12, y - 6, 24, 7, 3);
      else {
        g.fillRoundedRect(x - 4, y - 22, 8, 22, 3);
        g.fillStyle(0xc9b79a, 1).fillCircle(x, y - 27, 4);
      }
    }
  }

  destroy(): void {
    this.g.destroy();
  }
}
