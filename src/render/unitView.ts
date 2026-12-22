import { markerStyle } from './displayPrefs';
import Phaser from 'phaser';
import { t } from '../i18n/en';
import { type Unit, isAlive } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE, roleColor } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/** Draws soldiers as colored circles with their role letter. Reads unit state only. */
export class UnitView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels = new Map<number, Phaser.GameObjects.Text>();

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.units);
  }

  /** `hurt` = soldiers hit within the last HUD.hitFlashSeconds (flash ring). */
  draw(units: readonly Unit[], selected: ReadonlySet<number>, hurt: ReadonlySet<number> = new Set()): void {
    const g = this.g;
    g.clear();
    const ms = markerStyle();
    const r = RENDER_CONFIG.unitRadius * T * ms.scale;
    for (const u of units) {
      const p = tileToWorld(u.pos);
      const label = this.label(u).setPosition(p.x, p.y);
      if (!isAlive(u)) {
        // Fallen soldier: grey body with a dark cross. Stays where they fell.
        g.fillStyle(PALETTE.deadSoldier, 0.8).fillCircle(p.x, p.y, r);
        g.lineStyle(3, PALETTE.deadMark).lineBetween(p.x - r * 0.6, p.y - r * 0.6, p.x + r * 0.6, p.y + r * 0.6);
        g.lineBetween(p.x - r * 0.6, p.y + r * 0.6, p.x + r * 0.6, p.y - r * 0.6);
        label.setVisible(false);
        continue;
      }
      if (hurt.has(u.id)) {
        g.fillStyle(PALETTE.focus, 0.35).fillCircle(p.x, p.y, r + 7);
        g.lineStyle(2, PALETTE.focus, 0.95).strokeCircle(p.x, p.y, r + 8);
      }
      if (selected.has(u.id)) {
        g.lineStyle(3, PALETTE.selection, 0.95).strokeCircle(p.x, p.y, r + 5);
      }
      // Sneaking: crouched (slightly smaller, tighter shadow) and darker.
      const sneak = u.gait === 'sneak';
      const body = sneak ? r * RENDER_CONFIG.sneakScale : r;
      g.fillStyle(0x000000, 0.35).fillCircle(p.x + 1, p.y + (sneak ? 1.2 : 2.5), body);
      g.fillStyle(roleColor(u.roleId)).fillCircle(p.x, p.y, body);
      if (sneak) g.fillStyle(0x000000, RENDER_CONFIG.sneakShade).fillCircle(p.x, p.y, body);
      g.lineStyle(ms.outline, PALETTE.unitOutline).strokeCircle(p.x, p.y, body);
      label.setAlpha(sneak ? 0.75 : 1);
      if (u.stance === 'hold') {
        g.lineStyle(2, PALETTE.hold, 0.9).strokeRect(p.x - r - 3, p.y - r - 3, (r + 3) * 2, (r + 3) * 2);
      }
    }
  }

  private label(u: Unit): Phaser.GameObjects.Text {
    let text = this.labels.get(u.id);
    if (!text) {
      text = this.scene.add
        .text(0, 0, t.roles[u.roleId].letter, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: PALETTE.unitText,
        })
        .setOrigin(0.5)
        .setResolution(3)
        .setDepth(LAYER.units + 0.1);
      this.labels.set(u.id, text);
    }
    return text;
  }
}
