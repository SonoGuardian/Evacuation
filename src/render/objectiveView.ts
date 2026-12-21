import Phaser from 'phaser';
import { t } from '../i18n/en';
import type { ObjectiveState } from '../sim/objective';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { PALETTE } from './palette';

const T = RENDER_CONFIG.tileSize;

/** Extraction zone and the case. Drawn above the fog: the objective is known to the squad. */
export class ObjectiveView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zoneLabel: Phaser.GameObjects.Text;
  private readonly itemLabel: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(22);
    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#c8cfa8' };
    this.zoneLabel = scene.add.text(0, 0, t.objective.zoneLabel, style).setOrigin(0.5, 1).setResolution(3).setDepth(23);
    this.itemLabel = scene.add.text(0, 0, t.objective.itemLabel, style).setOrigin(0.5, 1).setResolution(3).setDepth(23);
  }

  draw(o: ObjectiveState): void {
    const g = this.g;
    g.clear();
    this.zoneLabel.setVisible(false);
    this.itemLabel.setVisible(false);
    if (o.zone) {
      const c = tileToWorld({ x: o.zone.x + 0.5, y: o.zone.y + 0.5 });
      const r = o.radius * T;
      g.fillStyle(PALETTE.zone, 0.08).fillCircle(c.x, c.y, r);
      dashedCircle(g, c.x, c.y, r, PALETTE.zone, 0.8);
      if (o.holdTimer > 0 && o.holdSeconds > 0) progressArc(g, c.x, c.y, r + 4, o.holdTimer / o.holdSeconds);
      this.zoneLabel.setPosition(c.x, c.y - r - 4).setVisible(true);
    }
    if (o.item) {
      const p = tileToWorld(o.item.pos);
      if (o.item.carriedBy === null) {
        this.caseShape(p.x, p.y, 1);
        if (o.searchTimer > 0) progressArc(g, p.x, p.y, T * 0.55, o.searchTimer / o.searchSeconds);
        this.itemLabel.setPosition(p.x, p.y - T * 0.45).setVisible(true);
      } else {
        // Carried: a small case at the carrier's shoulder.
        this.caseShape(p.x + T * 0.32, p.y - T * 0.3, 0.6);
      }
    }
  }

  private caseShape(x: number, y: number, scale: number): void {
    const w = T * 0.5 * scale;
    const h = T * 0.34 * scale;
    this.g.fillStyle(PALETTE.caseBody).fillRect(x - w / 2, y - h / 2, w, h);
    this.g.lineStyle(1.5, PALETTE.caseEdge).strokeRect(x - w / 2, y - h / 2, w, h);
    this.g.fillStyle(PALETTE.caseEdge).fillRect(x - w * 0.15, y - h / 2 - 2 * scale, w * 0.3, 2 * scale);
  }
}

function dashedCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number) {
  const segments = 28;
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
