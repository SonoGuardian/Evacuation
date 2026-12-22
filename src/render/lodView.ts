import Phaser from 'phaser';
import { LOD, MARKER_COLORS } from '../data/visuals';
import { t } from '../i18n/en';
import type { GridMap } from '../sim/map';
import type { World } from '../sim/world';
import { LAYER } from './art/layers';
import type { ArtLibrary } from './art/library';
import { RENDER_CONFIG } from './config';
import { DISPLAY_PREFS } from './displayPrefs';
import { pointsOfInterest } from './lodPoi';

const T = RENDER_CONFIG.tileSize;

/**
 * Zoom level of detail (TASK 9g). Below LOD.iconBelowTilePx px per tile, points of interest get
 * icons at a fixed screen size (crossfading in); above LOD.labelAboveTilePx, roofs that are still on
 * get their building type as a label.
 */
export class LodView {
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private readonly labels = new Map<number, Phaser.GameObjects.Text>();
  private iconAlpha = 0;
  private labelAlpha = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly lib: ArtLibrary,
  ) {}

  draw(world: World, seen: Uint8Array, roofs: readonly { id: number; x: number; y: number; w: number; h: number }[], cssZoom: number, dtMs: number): void {
    const tilePx = cssZoom * T;
    const step = DISPLAY_PREFS.reduceMotion ? 1 : Math.min(1, dtMs / LOD.fadeMs);
    this.iconAlpha = approach(this.iconAlpha, tilePx < LOD.iconBelowTilePx ? 1 : 0, step);
    this.labelAlpha = approach(this.labelAlpha, tilePx > LOD.labelAboveTilePx ? 1 : 0, step);
    const pois = this.iconAlpha > 0 ? pointsOfInterest(world, seen) : [];
    const size = LOD.poiIconPx / cssZoom;
    pois.forEach((p, i) => {
      const img = (this.icons[i] ??= this.scene.add.image(0, 0, this.lib.key('poi.container')).setDepth(LAYER.lod));
      img.setTexture(this.lib.key(p.key as 'poi.container')).setPosition(p.x * T, p.y * T).setDisplaySize(size, size).setAlpha(this.iconAlpha).setVisible(true);
    });
    for (let i = pois.length; i < this.icons.length; i++) this.icons[i].setVisible(false);
    this.drawLabels(world.map, roofs, cssZoom);
  }

  private drawLabels(map: GridMap, roofs: readonly { id: number; x: number; y: number; w: number; h: number }[], cssZoom: number): void {
    const on = new Set(roofs.map((r) => r.id));
    for (const [id, label] of this.labels) if (!on.has(id)) label.setVisible(false);
    if (this.labelAlpha <= 0) {
      for (const l of this.labels.values()) l.setVisible(false);
      return;
    }
    for (const r of roofs) {
      let label = this.labels.get(r.id);
      if (!label) {
        const type = map.buildings[r.id]?.type ?? '';
        const text = (t.run.briefing.buildingTypes[type] ?? type).toUpperCase();
        label = this.scene.add
          .text(0, 0, text, { fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#d8d4c8', stroke: `#${MARKER_COLORS.dark.toString(16).padStart(6, '0')}`, strokeThickness: 3 })
          .setOrigin(0.5, 0)
          .setResolution(2)
          .setDepth(LAYER.labels);
        this.labels.set(r.id, label);
      }
      const glyph = Math.min(2, Math.max(1, Math.min(r.w - 1, r.h - 1) * 0.35)) * T;
      label.setPosition((r.x + r.w / 2) * T, (r.y + r.h / 2) * T + glyph / 2 + 2 / cssZoom).setScale(1 / cssZoom).setAlpha(this.labelAlpha).setVisible(true);
    }
  }
}

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}
