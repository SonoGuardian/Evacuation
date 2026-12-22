import Phaser from 'phaser';
import { MARKER_COLORS, marker } from '../data/visuals';
import { t } from '../i18n/en';
import { type ObjectiveState, hintCenter } from '../sim/objective';
import { LAYER } from './art/layers';
import { RENDER_CONFIG } from './config';
import { tileToWorld } from './coords';
import { DISPLAY_PREFS } from './displayPrefs';
import { MarkerPen } from './markerPen';

const T = RENDER_CONFIG.tileSize;
const ZONE = marker('extraction').color;
const ITEM = marker('item').color;
const HINT = marker('hint').color;
/** Fill of an approximate-location circle (the spec's 35% read as too heavy over the map). */
const HINT_FILL = 0.12;
const PULSE_MS = 2400;

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/**
 * Extraction zone and objective items in the marker language (TASK 9e), drawn above the fog: the
 * squad knows its objective, but only approximately while a hint is active (TASK 8d).
 * Extraction = hatched green-grey area with a helipad ring and a slow pulse; item = case on a cyan
 * plinth ring; hint = dashed cyan circle with "?". Labels keep a fixed screen size with a dark stroke.
 */
export class ObjectiveView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pen: MarkerPen;
  private readonly zoneLabel: Phaser.GameObjects.Text;
  private readonly itemLabels: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(LAYER.objectives);
    this.pen = new MarkerPen(this.g);
    this.zoneLabel = this.makeLabel(ZONE);
  }

  private makeLabel(color: number): Phaser.GameObjects.Text {
    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', color: hex(color), stroke: hex(MARKER_COLORS.dark), strokeThickness: 3 };
    return this.scene.add.text(0, 0, '', style).setOrigin(0.5, 1).setResolution(2).setDepth(LAYER.labels);
  }

  draw(o: ObjectiveState, zoom = 1): void {
    const g = this.g;
    g.clear();
    this.pen.setZoom(zoom);
    const px = this.pen.px;
    this.zoneLabel.setVisible(false).setScale(px);
    for (const l of this.itemLabels) l.setVisible(false).setScale(px);
    if (o.zone) {
      const exact = { x: o.zone.x + 0.5, y: o.zone.y + 0.5 };
      if (o.zoneHint) {
        const c = tileToWorld(hintCenter(exact, o.zoneHint));
        this.hint(c.x, c.y, o.zoneHint.radius * T, this.zoneLabel, t.objective.hintLabel(t.objective.zoneLabel));
      } else {
        const c = tileToWorld(exact);
        const r = o.radius * T;
        this.extraction(c.x, c.y, r);
        if (o.holdTimer > 0 && o.holdSeconds > 0) this.pen.arc(c.x, c.y, r + 4 * px, o.holdTimer / o.holdSeconds, MARKER_COLORS.white);
        this.zoneLabel.setText(t.objective.zoneLabel).setColor(hex(ZONE)).setOrigin(0.5, 1).setPosition(c.x, c.y - r - 4 * px).setVisible(true);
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
        this.hint(c.x, c.y, item.hint.radius * T, label, t.objective.hintLabel(name));
        return;
      }
      const p = tileToWorld(item.pos);
      this.pen.ring(p.x, p.y, T * 0.48, ITEM, 2, 0.9); // plinth ring
      g.fillStyle(ITEM, 0.12).fillCircle(p.x, p.y, T * 0.48);
      this.caseShape(p.x, p.y, 1);
      if (item.searchTimer > 0 && o.searchSeconds > 0) this.pen.arc(p.x, p.y, T * 0.62, item.searchTimer / o.searchSeconds, MARKER_COLORS.white);
      label.setText(name).setColor(hex(ITEM)).setOrigin(0.5, 1).setPosition(p.x, p.y - T * 0.55).setVisible(true);
    });
  }

  private extraction(x: number, y: number, r: number): void {
    const pulse = DISPLAY_PREFS.reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin((this.scene.time.now / PULSE_MS) * Math.PI * 2);
    this.g.fillStyle(ZONE, 0.06 + 0.04 * pulse).fillCircle(x, y, r);
    this.pen.hatch(x, y, r, ZONE, 0.22, T * 0.45);
    this.pen.ring(x, y, r, ZONE, 2, 0.75 + 0.2 * pulse);
    this.pen.ring(x, y, Math.min(r * 0.45, T * 1.2), ZONE, 2.5, 0.9); // helipad ring
    // "H" in the helipad ring.
    const h = Math.min(r * 0.25, T * 0.6);
    const w = h * 0.7;
    this.pen.line([{ x: x - w, y: y - h }, { x: x - w, y: y + h }], ZONE, 2.5, 0.9);
    this.pen.line([{ x: x + w, y: y - h }, { x: x + w, y: y + h }], ZONE, 2.5, 0.9);
    this.pen.line([{ x: x - w, y }, { x: x + w, y }], ZONE, 2.5, 0.9);
  }

  /** Approximate location: dashed cyan circle, light fill, "?" label in the middle. */
  private hint(x: number, y: number, r: number, label: Phaser.GameObjects.Text, text: string): void {
    this.g.fillStyle(HINT, HINT_FILL).fillCircle(x, y, r);
    this.pen.ring(x, y, r, HINT, 2, 0.85, 18);
    label.setText(text).setColor(hex(HINT)).setOrigin(0.5, 0.5).setPosition(x, y).setVisible(true);
  }

  private label(i: number): Phaser.GameObjects.Text {
    while (this.itemLabels.length <= i) this.itemLabels.push(this.makeLabel(ITEM).setScale(this.pen.px));
    return this.itemLabels[i];
  }

  private caseShape(x: number, y: number, scale: number): void {
    const w = T * 0.5 * scale;
    const h = T * 0.34 * scale;
    const g = this.g;
    g.fillStyle(MARKER_COLORS.dark, 0.8).fillRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3);
    g.fillStyle(0x6a6250).fillRect(x - w / 2, y - h / 2, w, h);
    g.lineStyle(1.5, ITEM).strokeRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle(ITEM).fillRect(x - w * 0.15, y - h / 2 - 2.5 * scale, w * 0.3, 2.5 * scale);
  }
}
