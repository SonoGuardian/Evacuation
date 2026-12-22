import Phaser from 'phaser';
import { BARK_RULES } from '../data/barks';
import { RENDER_CONFIG } from './config';
import { LAYER } from './art/layers';
import { tileToWorld } from './coords';
import { DISPLAY_PREFS } from './displayPrefs';
import { markerScale } from './markerPen';
import type { BubbleSpot } from '../ui/barks/bubbleLayout';

const T = RENDER_CONFIG.tileSize;
/** Bubble look in screen px (fixed size whatever the zoom). */
const STYLE = {
  fontPx: 13,
  fontPxHigh: 15,
  padX: 7,
  padY: 4,
  /** Gap above the unit's health bar (screen px). */
  lift: 12,
  fill: 0x15181b,
  fillAlpha: 0.88,
  outline: 0x9aa3ab,
  outlineHigh: 0xf2f2f2,
  text: '#e8e6df',
} as const;

/**
 * Bark bubbles (TASK 12c): a dark pill with one short line above the soldier, pooled (never more
 * than BARK_RULES.maxBubbles objects), fixed screen size, above units/roofs/fog so a line is never
 * hidden but below the badges so it never covers them. Reads a pure layout, mutates nothing.
 */
export class BarkView {
  private readonly pool: { g: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text }[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    for (let i = 0; i < BARK_RULES.maxBubbles + 1; i++) {
      const g = scene.add.graphics().setDepth(LAYER.overlays + 0.5).setVisible(false);
      const text = scene.add
        .text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: `${STYLE.fontPx}px`, color: STYLE.text })
        .setOrigin(0.5, 1)
        .setResolution(3)
        .setDepth(LAYER.overlays + 0.51)
        .setVisible(false);
      this.pool.push({ g, text });
    }
  }

  /** `color` = squad accent for the outline (TASK 12e), `zoom` = camera zoom. */
  draw(spots: readonly BubbleSpot[], zoom: number, color: number | null): void {
    const px = 1 / Math.max(zoom, 1e-3);
    const k = Math.max(1, markerScale(zoom));
    const high = DISPLAY_PREFS.highContrast;
    const font = high ? STYLE.fontPxHigh : STYLE.fontPx;
    this.pool.forEach((slot, i) => {
      const s = spots[i];
      if (!s || s.alpha <= 0) {
        slot.g.setVisible(false);
        slot.text.setVisible(false);
        return;
      }
      const unit = tileToWorld({ x: s.x, y: s.y });
      const scale = px * k;
      slot.text.setText(s.text).setFontSize(font).setScale(scale).setAlpha(s.alpha).setVisible(true);
      const w = slot.text.width * scale + STYLE.padX * 2 * scale;
      const h = slot.text.height * scale + STYLE.padY * 2 * scale;
      // Keep the whole pill on screen when the soldier stands near the edge of the view.
      const view = this.scene.cameras.main.worldView;
      const margin = 4 * scale;
      const x = Math.min(Math.max(unit.x, view.x + w / 2 + margin), view.right - w / 2 - margin);
      const p = { x, y: unit.y };
      const baseY = p.y - RENDER_CONFIG.unitRadius * T - 9 - STYLE.lift * scale - s.stack * (h + 4 * scale);
      slot.text.setPosition(p.x, baseY - STYLE.padY * scale);
      const g = slot.g.clear().setVisible(true).setAlpha(s.alpha);
      g.fillStyle(STYLE.fill, STYLE.fillAlpha).fillRoundedRect(p.x - w / 2, baseY - h, w, h, h / 2);
      g.lineStyle((high ? 2.5 : 1.25) * scale, high ? STYLE.outlineHigh : (color ?? STYLE.outline), 0.95);
      g.strokeRoundedRect(p.x - w / 2, baseY - h, w, h, h / 2);
    });
  }
}
