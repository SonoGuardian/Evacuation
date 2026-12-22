import { markerStyle } from './displayPrefs';
import Phaser from 'phaser';
import { t } from '../i18n/en';
import { type Unit, isAlive } from '../sim/unit';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE } from './palette';
import { MarkerPen } from './markerPen';
import { PROCEDURAL_UNIT_ART, type UnitArt } from './art/unitArt';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/** Draws soldiers (bodies from UnitArt) with their role letter and markers. Reads unit state only. */
export class UnitView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels = new Map<number, Phaser.GameObjects.Text>();

  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly pen: MarkerPen;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly art: UnitArt = PROCEDURAL_UNIT_ART,
  ) {
    this.marks = scene.add.graphics().setDepth(LAYER.units - 0.1);
    this.pen = new MarkerPen(this.marks);
    this.g = scene.add.graphics().setDepth(LAYER.units);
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
      const label = this.label(u).setPosition(p.x, p.y);
      const spot = { x: p.x, y: p.y, r, outline: ms.outline };
      if (!isAlive(u)) {
        this.art.soldierDead(g, u, spot);
        label.setVisible(false);
        continue;
      }
      // Marker language (TASK 9h): outlined strokes in screen px, like order and objective markers.
      if (hurt.has(u.id)) {
        g.fillStyle(PALETTE.focus, 0.35).fillCircle(p.x, p.y, r + 7);
        pen.ring(p.x, p.y, r + 8, PALETTE.focus, 2, 0.95);
      }
      if (selected.has(u.id)) pen.ring(p.x, p.y, r + 5, PALETTE.selection, 2.5, 0.95);
      if (u.stance === 'hold') pen.bracket(p.x, p.y, r + 4, PALETTE.hold, 0.9);
      this.art.soldier(g, u, spot);
      label.setAlpha(u.gait === 'sneak' ? 0.75 : 1);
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
