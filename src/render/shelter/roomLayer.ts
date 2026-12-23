import Phaser from 'phaser';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import { t } from '../../i18n/en';
import type { CellView, ShelterView } from '../../ui/base/shelterView';
import { cellRect } from './geometry';
import { bakeRoom, roomKey, type ShelterArtSource } from './roomPainter';
import { SP } from './shelterPalette';

/**
 * Rooms of the cross-section (TASK 14b/14c): one baked image per cell plus readable overlays
 * (name, level plaque, badges, Build / dig labels, selection and focus frames). Diff-based: a cell is
 * redrawn only when what it shows changed.
 */
interface CellObjects {
  sig: string;
  root: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  overlay: Phaser.GameObjects.Container;
  dim: Phaser.GameObjects.Rectangle;
  frame: Phaser.GameObjects.Graphics;
}

const V = t.base.view;
const HEX = (s: string) => Phaser.Display.Color.HexStringToColor(s).color;

export class RoomLayer {
  private readonly cells = new Map<string, CellObjects>();
  private readonly badgeRows = new Map<string, { scale: number; widths: number[] }>();
  /** Badge hit areas in world units, for badge taps. */
  readonly badgeHits: { cellId: string; badge: string; x: number; y: number; w: number; h: number }[] = [];

  /** All rooms live in one container, so layers added later (figures, fx) draw on top. */
  private readonly layer: Phaser.GameObjects.Container;

  constructor(
    private readonly scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    private art: ShelterArtSource,
  ) {
    this.layer = scene.add.container(0, 0);
    parent.add(this.layer);
  }

  setArt(art: ShelterArtSource): void {
    this.art = art;
    for (const c of this.cells.values()) c.sig = '';
  }

  /** Redraw changed cells; `fontWorld` keeps labels at a readable on-screen size; `res` = texture px per unit. */
  update(view: ShelterView, fontWorld: number, res: number, names: (id: string) => string): void {
    this.badgeHits.length = 0;
    for (const cell of view.cells) {
      const expansion = view.expansion?.cellId === cell.cellId ? view.expansion : null;
      const sig = JSON.stringify([cell.state, cell.moduleId, cell.level, cell.fill, cell.badges, cell.next, expansion, fontWorld, res]);
      let obj = this.cells.get(cell.cellId);
      if (!obj) obj = this.create(cell);
      if (obj.sig !== sig) {
        this.redraw(obj, cell, expansion, fontWorld, res, names);
        obj.sig = sig;
      }
      this.collectBadges(cell, fontWorld);
    }
  }

  /** Dim every cell but the selected one; draw the focus frame. */
  highlight(selected: string | null, focus: string | null, pulse: number): void {
    for (const [id, c] of this.cells) {
      c.dim.setVisible(selected !== null && selected !== id);
      c.frame.clear();
      const on = id === selected || id === focus;
      if (!on) continue;
      const r = { w: SHELTER_GEOM.cellW, h: SHELTER_GEOM.cellH };
      c.frame.lineStyle(id === selected ? 4 : 3, HEX(id === selected ? SP.frame : SP.focus), 1);
      const grow = id === selected ? pulse * 3 : 0;
      c.frame.strokeRect(-grow, -grow, r.w + grow * 2, r.h + grow * 2);
    }
  }

  /** A cell's root container (fx attach here). */
  rootOf(cellId: string): Phaser.GameObjects.Container | undefined {
    return this.cells.get(cellId)?.root;
  }

  destroy(): void {
    for (const c of this.cells.values()) c.root.destroy();
    this.cells.clear();
  }

  private create(cell: CellView): CellObjects {
    const r = cellRect(cell.col, cell.row);
    const root = this.scene.add.container(r.x, r.y);
    const image = this.scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0);
    const overlay = this.scene.add.container(0, 0);
    const dim = this.scene.add.rectangle(0, 0, r.w, r.h, 0x060608, 0.5).setOrigin(0, 0).setVisible(false);
    const frame = this.scene.add.graphics();
    root.add([image, overlay, dim, frame]);
    this.layer.add(root);
    const obj: CellObjects = { sig: '', root, image, overlay, dim, frame };
    this.cells.set(cell.cellId, obj);
    return obj;
  }

  private redraw(obj: CellObjects, cell: CellView, expansion: ShelterView['expansion'], font: number, res: number, names: (id: string) => string): void {
    const spec = { state: cell.state, moduleId: cell.moduleId, level: cell.level, fill: cell.fill, next: cell.next, seed: cell.col * 31 + cell.row * 7 + 3 };
    const key = `shelter-room:${roomKey(spec)}:${res}:${this.artId()}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, bakeRoom(spec, res, this.art));
    obj.image.setTexture(key).setDisplaySize(SHELTER_GEOM.cellW, SHELTER_GEOM.cellH);
    obj.overlay.removeAll(true);
    const W = SHELTER_GEOM.cellW;
    const H = SHELTER_GEOM.cellH;
    const text = (x: number, y: number, s: string, size = font, color = '#e8e2d4') =>
      this.scene.add
        .text(x, y, s, { fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#0c0b0a', strokeThickness: Math.max(2, size / 5) })
        .setResolution(Math.max(1, res));
    if (cell.state === 'empty') {
      obj.overlay.add(text(W / 2, 70, V.build).setOrigin(0.5, 0));
    } else if (cell.state === 'locked') {
      const label = expansion ? V.dig(expansion.epCost) : V.locked;
      obj.overlay.add(text(W / 2, H / 2, `${expansion ? '⛏ ' : '🔒 '}${label}`, font, expansion?.canAfford ? '#f1d38a' : '#b8b0a2').setOrigin(0.5, 0.5));
    } else if (cell.moduleId) {
      const title = text(6, 10, names(cell.moduleId)).setOrigin(0, 0);
      if (title.width > W - 10) title.setScale((W - 10) / title.width);
      obj.overlay.add(title);
      // Level plaque with pips (always drawn) under the name, then "core".
      const g = this.scene.add.graphics();
      const pw = font * 2.6;
      const py = 12 + font * 1.25;
      g.fillStyle(0x0c0b0a, 0.75).fillRect(6, py, pw, font * 1.1);
      for (let i = 0; i < 3; i++) g.fillStyle(i < (cell.level ?? 0) ? HEX(SP.lamp) : 0x3a3530, 1).fillCircle(6 + pw * (0.22 + i * 0.28), py + font * 0.55, font * 0.26);
      obj.overlay.add(g);
      if (cell.state === 'core') obj.overlay.add(text(12 + pw, py - font * 0.05, V.core, font * 0.85, '#b8b0a2').setOrigin(0, 0));
    }
    // Badges: icon + short label on a light chip, in a row that shrinks to fit the cell width.
    const row = this.scene.add.container(4, H - 4);
    let bx = 0;
    for (const b of cell.badges) {
      const label = `${V.badgeIcons[b] ?? ''} ${V.badges[b] ?? b}`;
      const tx = text(bx + font * 0.4, -2, label, font * 0.9, '#0c0b0a').setOrigin(0, 1).setStroke('#0c0b0a', 0);
      const bg = this.scene.add.rectangle(bx, 0, tx.width + font * 0.8, font * 1.4, HEX(SP.frame), 0.95).setOrigin(0, 1);
      row.add([bg, tx]);
      bx += tx.width + font * 1.2;
    }
    const fit = Math.min(1, (W - 8) / Math.max(1, bx - font * 0.4));
    row.setScale(fit);
    this.badgeRows.set(cell.cellId, { scale: fit, widths: row.list.filter((_, i) => i % 2 === 0).map((o) => (o as Phaser.GameObjects.Rectangle).width) });
    obj.overlay.add(row);
  }

  private collectBadges(cell: CellView, font: number): void {
    // Badge boxes as laid out in redraw, for tap-through (at least 44 css px tall via `font`).
    const r = cellRect(cell.col, cell.row);
    const laid = this.badgeRows.get(cell.cellId);
    if (!laid) return;
    let bx = 4;
    cell.badges.forEach((b, i) => {
      const w = (laid.widths[i] ?? 0) * laid.scale;
      const h = Math.max(font * 1.4 * laid.scale, font * 2.2);
      this.badgeHits.push({ cellId: cell.cellId, badge: b, x: r.x + bx, y: r.y + r.h - 4 - h, w, h });
      bx += w + font * 0.4 * laid.scale;
    });
  }

  private artId(): string {
    return this.art === undefined ? 'none' : (this.art as { id?: string }).id ?? 'fallback';
  }
}
