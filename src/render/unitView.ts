import { DISPLAY_PREFS } from './displayPrefs';
import { markerStyle } from './displayPrefs';
import Phaser from 'phaser';
import { t } from '../i18n/en';
import { type Unit, isAlive } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE, roleColor } from './palette';
import { UNIT_CHIP } from '../data/units/unitKinds';
import { MarkerPen } from './markerPen';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/**
 * Soldier overlays: selection ring, hold brackets, hit ring and the role letter (bodies are sprites in
 * UnitBodyView). Reads unit state only.
 */
export class UnitView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels = new Map<number, Phaser.GameObjects.Text>();

  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly pen: MarkerPen;

  constructor(private readonly scene: Phaser.Scene) {
    this.marks = scene.add.graphics().setDepth(LAYER.units - 0.1);
    this.pen = new MarkerPen(this.marks);
    this.g = scene.add.graphics().setDepth(LAYER.units + 0.1);
  }

  /** `hurt` = soldiers hit within the last HUD.hitFlashSeconds (flash ring). */
  draw(units: readonly Unit[], selected: ReadonlySet<number>, hurt: ReadonlySet<number>, cssZoom: number): void {
    const g = this.g;
    g.clear();
    this.marks.clear();
    const pen = this.pen.setZoom(cssZoom);
    const ms = markerStyle();
    const r = RENDER_CONFIG.unitRadius * T * ms.scale;
    for (const u of units) {
      const p = tileToWorld(u.pos);
      // Role chip (TASK 10c): a small role-coloured disc with the letter beside the body, fixed screen size.
      const chip = UNIT_CHIP.radius * pen.px * pen.k;
      const cx = p.x + r * UNIT_CHIP.offset;
      const cy = p.y + r * UNIT_CHIP.offset;
      const label = this.label(u).setPosition(cx, cy).setScale(UNIT_CHIP.textScale * pen.px * pen.k);
      if (!isAlive(u)) {
        label.setVisible(false);
        continue;
      }
      // Marker language (TASK 9h): outlined strokes in screen px, like order and objective markers.
      if (hurt.has(u.id)) {
        g.fillStyle(PALETTE.focus, 0.35).fillCircle(p.x, p.y, r + 7);
        pen.ring(p.x, p.y, r + 8, PALETTE.focus, 2, 0.95);
      }
      if (selected.has(u.id)) pen.ring(p.x, p.y, r + 5, DISPLAY_PREFS.squadColor, 2.5, 0.95);
      if (u.stance === 'hold') pen.bracket(p.x, p.y, r + 4, PALETTE.hold, 0.9);
      g.fillStyle(PALETTE.unitOutline, 0.9).fillCircle(cx, cy, chip + pen.px);
      g.fillStyle(roleColor(u.roleId)).fillCircle(cx, cy, chip);
      label.setAlpha(u.gait === 'sneak' ? 0.75 : 1).setVisible(true);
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
        .setDepth(LAYER.units + 0.11);
      this.labels.set(u.id, text);
    }
    return text;
  }
}
