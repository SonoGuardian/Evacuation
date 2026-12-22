import type Phaser from 'phaser';
import type { Unit, Zombie } from '../../sim/unit';
import { PALETTE, ZOMBIE_STYLES, roleColor } from '../palette';
import { RENDER_CONFIG } from '../config';

/** Where and how big to draw one body, in world px. */
export interface BodySpot {
  x: number;
  y: number;
  /** Body radius. */
  r: number;
  /** Outline width (wider in high contrast). */
  outline: number;
}

/**
 * Soldier and zombie bodies (CLAUDE.md asset policy 8, TASK 9h). The views own selection rings, badges,
 * labels and health bars; a UnitArt only draws the body, so a sprite set can replace it without
 * touching gameplay or the marker language. Bodies must stay readable as circles with a dark outline
 * at small zoom.
 */
export interface UnitArt {
  readonly id: string;
  soldier(g: Phaser.GameObjects.Graphics, u: Unit, at: BodySpot): void;
  soldierDead(g: Phaser.GameObjects.Graphics, u: Unit, at: BodySpot): void;
  zombie(g: Phaser.GameObjects.Graphics, z: Zombie, at: BodySpot, hitFlash: boolean): void;
  zombieDead(g: Phaser.GameObjects.Graphics, z: Zombie, at: BodySpot): void;
}

/** Default bodies: the procedural circles used since TASK 1, unchanged. */
export const PROCEDURAL_UNIT_ART: UnitArt = {
  id: 'procedural',

  soldier(g, u, { x, y, r, outline }) {
    // Sneaking: crouched (slightly smaller, tighter shadow) and darker.
    const sneak = u.gait === 'sneak';
    const body = sneak ? r * RENDER_CONFIG.sneakScale : r;
    g.fillStyle(0x000000, 0.35).fillCircle(x + 1, y + (sneak ? 1.2 : 2.5), body);
    g.fillStyle(roleColor(u.roleId)).fillCircle(x, y, body);
    if (sneak) g.fillStyle(0x000000, RENDER_CONFIG.sneakShade).fillCircle(x, y, body);
    g.lineStyle(outline, PALETTE.unitOutline).strokeCircle(x, y, body);
  },

  soldierDead(g, _u, { x, y, r }) {
    // Fallen soldier: grey body with a dark cross. Stays where they fell.
    g.fillStyle(PALETTE.deadSoldier, 0.8).fillCircle(x, y, r);
    g.lineStyle(3, PALETTE.deadMark).lineBetween(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6);
    g.lineBetween(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6);
  },

  zombie(g, z, { x, y, r, outline }, hitFlash) {
    const style = ZOMBIE_STYLES[z.type];
    if (z.idle === 'sleeping') {
      // Lying down: a flat, darker shape. Wakes into the normal round body.
      g.fillStyle(0x000000, 0.3).fillEllipse(x + 1.5, y + 2.5, r * 2.3, r * 1.2);
      g.fillStyle(style.dark).fillEllipse(x, y, r * 2.3, r * 1.2);
      g.lineStyle(1.5, style.body, 0.8).strokeEllipse(x, y, r * 2.3, r * 1.2);
      return;
    }
    g.fillStyle(0x000000, 0.35).fillCircle(x + 1.5, y + 2.5, r);
    g.fillStyle(style.body).fillCircle(x, y, r);
    g.lineStyle(outline, outline > 2 ? 0x000000 : style.dark).strokeCircle(x, y, r);
    g.fillStyle(style.dark).fillCircle(x, y, r * 0.35);
    if (hitFlash) g.fillStyle(0xf4eee0, 0.55).fillCircle(x, y, r);
  },

  zombieDead(g, z, { x, y, r }) {
    const style = ZOMBIE_STYLES[z.type];
    g.fillStyle(PALETTE.deadMark, 0.75).fillEllipse(x, y + 2, r * 2.4, r * 1.6);
    g.lineStyle(2, style.dark, 0.9);
    g.lineBetween(x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5);
    g.lineBetween(x - r * 0.5, y + r * 0.5, x + r * 0.5, y - r * 0.5);
  },
};
