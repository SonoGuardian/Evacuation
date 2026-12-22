import Phaser from 'phaser';
import { t } from '../i18n/en';
import { type ObjectiveState, hintCenter } from '../sim/objective';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE } from './palette';
import { LAYER } from './art/layers';

const T = RENDER_CONFIG.tileSize;

/**
 * Extraction zone and objective items. Drawn above the fog: the squad knows its objective, but only
 * approximately while a hint is active (TASK 8d): then a dashed hint circle is drawn instead.
 */
export class ObjectiveView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zoneLabel: Phaser.GameObjects.Text;
  private readonly itemLabels: Phaser.GameObjects.Text[] = [];
  private readonly style = { fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#c8cfa8' };

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.objectives);
    this.zoneLabel = scene.add.text(0, 0, t.objective.zoneLabel, this.style).setOrigin(0.5, 1).setResolution(3).setDepth(LAYER.labels);
  }

  draw(o: ObjectiveState): void {
    const g = this.g;
    g.clear();
    this.zoneLabel.setVisible(false);
    for (const l of this.itemLabels) l.setVisible(false);
    if (o.zone) {
      const exact = { x: o.zone.x + 0.5, y: o.zone.y + 0.5 };
      if (o.zoneHint) {
        const c = tileToWorld(hintCenter(exact, o.zoneHint));
        hintCircle(g, c.x, c.y, o.zoneHint.radius * T);
        this.zoneLabel.setText(t.objective.hintLabel(t.objective.zoneLabel)).setPosition(c.x, c.y - o.zoneHint.radius * T - 4).setVisible(true);
      } else {
        const c = tileToWorld(exact);
        const r = o.radius * T;
        g.fillStyle(PALETTE.zone, 0.08).fillCircle(c.x, c.y, r);
        dashedCircle(g, c.x, c.y, r, PALETTE.zone, 0.8);
        if (o.holdTimer > 0 && o.holdSeconds > 0) progressArc(g, c.x, c.y, r + 4, o.holdTimer / o.holdSeconds);
        this.zoneLabel.setText(t.objective.zoneLabel).setPosition(c.x, c.y - r - 4).setVisible(true);
      }
    }
    const name = o.type === 'collect' ? t.objective.collectLabel : t.objective.itemLabel;
    o.items.forEach((item, i) => {
      const label = this.label(i);
      if (item.carriedBy !== null) {
        const p = tileToWorld(item.pos);
        this.caseShape(p.x + T * 0.32, p.y - T * 0.3, 0.6); // at the carrier's shoulder
        return;
      }
      if (item.hint) {
        const c = tileToWorld(hintCenter(item.pos, item.hint));
        hintCircle(g, c.x, c.y, item.hint.radius * T);
        label.setText(t.objective.hintLabel(name)).setPosition(c.x, c.y).setOrigin(0.5, 0.5).setVisible(true);
        return;
      }
      const p = tileToWorld(item.pos);
      this.caseShape(p.x, p.y, 1);
      if (item.searchTimer > 0 && o.searchSeconds > 0) progressArc(g, p.x, p.y, T * 0.55, item.searchTimer / o.searchSeconds);
      label.setText(name).setPosition(p.x, p.y - T * 0.45).setOrigin(0.5, 1).setVisible(true);
    });
  }

  private label(i: number): Phaser.GameObjects.Text {
    while (this.itemLabels.length <= i) {
      this.itemLabels.push(this.scene.add.text(0, 0, '', this.style).setOrigin(0.5, 1).setResolution(3).setDepth(LAYER.labels));
    }
    return this.itemLabels[i];
  }

  private caseShape(x: number, y: number, scale: number): void {
    const w = T * 0.5 * scale;
    const h = T * 0.34 * scale;
    this.g.fillStyle(PALETTE.caseBody).fillRect(x - w / 2, y - h / 2, w, h);
    this.g.lineStyle(1.5, PALETTE.caseEdge).strokeRect(x - w / 2, y - h / 2, w, h);
    this.g.fillStyle(PALETTE.caseEdge).fillRect(x - w * 0.15, y - h / 2 - 2 * scale, w * 0.3, 2 * scale);
  }
}

/** Approximate area: faint fill and a sparse dashed ring. */
function hintCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  g.fillStyle(PALETTE.zone, 0.05).fillCircle(x, y, r);
  dashedCircle(g, x, y, r, PALETTE.zone, 0.55, 44);
}

function dashedCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number, segments = 28) {
  g.lineStyle(2, color, alpha);
  for (let i = 0; i < segments; i += 2) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, r, a0, a1);
    g.strokePath();
  }
}

function progressArc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, frac: number) {
  g.lineStyle(3, PALETTE.selection, 0.9);
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac));
  g.strokePath();
}
