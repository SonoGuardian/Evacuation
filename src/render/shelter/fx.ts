import Phaser from 'phaser';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import { t } from '../../i18n/en';
import type { DepartureParams, ReturnParams, ShelterFxEvent } from '../../ui/base/shelterFxPlan';
import { unit } from '../art/hash';
import { FxQueue, type FxItem } from './fxQueue';
import { cellRect, hatchRect, shaftRect } from './geometry';

/**
 * Plays shelter feedback (TASK 14e/14f) from the pure queue: tap pulse, build scaffold and dust,
 * upgrade flash and level pop, demolish collapse, dig-out, craft sparks, departure and return.
 * State is committed before any of this starts; nothing here changes the base.
 */
type CellPos = { col: number; row: number };

export class ShelterFx {
  readonly queue: FxQueue;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly skipHint: Phaser.GameObjects.Text;
  private cells = new Map<string, CellPos>();
  private animateNow = true;

  constructor(
    private readonly scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    _rootOf: (id: string) => Phaser.GameObjects.Container | undefined,
  ) {
    this.queue = new FxQueue(() => this.animateNow);
    this.g = scene.add.graphics();
    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#f1d38a', stroke: '#0c0b0a', strokeThickness: 4 };
    this.label = scene.add.text(0, 0, '', style).setOrigin(0.5, 1).setVisible(false);
    this.skipHint = scene.add.text(0, 0, t.base.view.skip, { ...style, fontSize: '16px', color: '#d8d4c8' }).setOrigin(0.5, 0).setVisible(false);
    parent.add([this.g, this.label, this.skipHint]);
  }

  /** Where each cell is (the scene passes this with every view). */
  setCells(cells: readonly ({ cellId: string } & CellPos)[], animate: boolean): void {
    this.cells = new Map(cells.map((c) => [c.cellId, { col: c.col, row: c.row }]));
    this.animateNow = animate;
  }

  tapPulse(cellId: string): void {
    this.queue.push('tap', `tap:${cellId}:${this.scene.time.now}`, { cellId });
  }

  play(e: ShelterFxEvent): void {
    this.queue.push(e.kind, `${e.kind}:${e.cellId}:${'level' in e ? e.level : ''}`, { cellId: e.cellId, data: e });
  }

  departure(p: DepartureParams, done: () => void): void {
    this.queue.push('departure', 'departure', { data: p, onDone: done });
  }

  arrival(p: ReturnParams, glowCell: string | null, done: () => void): void {
    this.queue.push('return', 'return', { data: { ...p, glowCell }, onDone: done });
  }

  /** Tap during departure/return ends it (true). */
  skip(): boolean {
    return this.queue.skip();
  }

  update(delta: number): void {
    this.queue.update(delta);
    const g = this.g;
    g.clear();
    this.label.setVisible(false);
    this.skipHint.setVisible(this.queue.blocking());
    for (const i of this.queue.items) this.draw(i);
  }

  destroy(): void {
    this.queue.cancelAll();
    this.g.destroy();
    this.label.destroy();
    this.skipHint.destroy();
  }

  private rect(cellId?: string) {
    const c = cellId ? this.cells.get(cellId) : undefined;
    return c ? cellRect(c.col, c.row) : null;
  }

  private draw(i: FxItem): void {
    const g = this.g;
    const p = i.progress;
    const r = this.rect(i.cellId);
    switch (i.kind) {
      case 'tap':
        if (r) g.lineStyle(3, 0xf1d38a, 1 - p).strokeRect(r.x - p * 6, r.y - p * 6, r.w + p * 12, r.h + p * 12);
        break;
      case 'build':
        if (!r) break;
        // Scaffold over the room, fading as the props "arrive"; dust puffs at the floor.
        g.fillStyle(0x2b2723, 1 - p).fillRect(r.x, r.y, r.w, r.h);
        g.lineStyle(2, 0x8c8072, 1 - p);
        for (let x = 12; x < r.w; x += 30) g.lineBetween(r.x + x, r.y + 8, r.x + x, r.y + r.h - 12);
        for (let y = 30; y < r.h; y += 34) g.lineBetween(r.x + 6, r.y + y, r.x + r.w - 6, r.y + y);
        this.dust(r, p);
        break;
      case 'upgrade':
        if (!r) break;
        g.fillStyle(0xfff2c8, 0.5 * (1 - p)).fillRect(r.x, r.y, r.w, r.h);
        this.label.setText(`▲ ${t.base.view.level((i.data as ShelterFxEvent & { level: number }).level)}`).setPosition(r.x + r.w - 30, r.y + 24 - p * 18).setAlpha(1 - p * p).setVisible(true);
        break;
      case 'demolish':
        if (!r) break;
        for (let k = 0; k < 10; k++) {
          const fall = Math.min(1, p * 1.4 - k * 0.04);
          if (fall <= 0) continue;
          g.fillStyle(k % 2 ? 0x57504a : 0x3d3833, 1).fillRect(r.x + 10 + unit(k, 1, 5) * (r.w - 30), r.y + 10 + fall * (r.h - 34), 14, 10);
        }
        this.dust(r, p);
        break;
      case 'expand':
        if (!r) break;
        g.fillStyle(0x1a1816, 1 - p).fillRect(r.x, r.y, r.w, r.h);
        this.label.setText('⛏').setPosition(r.x + r.w / 2, r.y + r.h / 2 + Math.sin(p * Math.PI * 6) * 6).setAlpha(1 - p).setVisible(true);
        break;
      case 'craft':
        if (!r) break;
        for (let k = 0; k < 8; k++) g.fillStyle(0xffc46a, 1 - p).fillRect(r.x + r.w * 0.45 + Math.cos(k) * p * 26, r.y + 76 - Math.sin(k + 1) * p * 22, 2.5, 2.5);
        break;
      case 'departure':
        this.departing(i.data as DepartureParams, p);
        break;
      case 'return':
        this.returning(i.data as ReturnParams & { glowCell: string | null }, p);
        break;
      default:
        break;
    }
  }

  private dust(r: { x: number; y: number; w: number; h: number }, p: number): void {
    for (let k = 0; k < 6; k++) this.g.fillStyle(0xb8ae9a, 0.3 * (1 - p)).fillCircle(r.x + 20 + k * (r.w - 40) / 5, r.y + r.h - 16 - p * 10, 6 + p * 12);
  }

  private figure(x: number, y: number, pack: number, crate = false): void {
    const g = this.g;
    g.fillStyle(0x0c0b0a, 0.9).fillRoundedRect(x - 5, y - 23, 10, 24, 4).fillCircle(x, y - 27, 5);
    g.fillStyle(0x9a9a82, 1).fillRoundedRect(x - 4, y - 22, 8, 22, 3);
    g.fillStyle(0xc9b79a, 1).fillCircle(x, y - 27, 4);
    g.fillStyle(0x5b6146, 1).fillRect(x + 3, y - 20, pack, pack + 4);
    if (crate) g.fillStyle(0x6b5036, 1).fillRect(x - 10, y - 16, 10, 9);
  }

  /** Climb the shaft, out of the hatch, off to the right. */
  private departing(d: DepartureParams, p: number): void {
    const s = shaftRect({ cols: 3, rows: 3 });
    const h = hatchRect();
    const pack = d.heavy ? 9 : 5;
    this.hint(h);
    for (let k = 0; k < d.figures; k++) {
      const q = Math.max(0, Math.min(1, p * 1.3 - k * 0.08));
      const x = q < 0.55 ? s.x + s.w / 2 : h.x + h.w / 2 + ((q - 0.55) / 0.45) * 320;
      const y = q < 0.55 ? s.y + s.h * 0.4 - (q / 0.55) * (s.h * 0.4 - 4) + 16 : SHELTER_GEOM.surfaceH - 2;
      if (q < 1) this.figure(x, y, pack);
    }
  }

  /** In from the right, down the hatch; crates carried or left outside; a loss is an empty hatch. */
  private returning(d: ReturnParams & { glowCell: string | null }, p: number): void {
    const h = hatchRect();
    const g = this.g;
    this.hint(h);
    if (d.outcome === 'lost') {
      if (Math.floor(p * 6) % 2 === 0) g.fillStyle(0xffb347, 1).fillCircle(h.x + h.w + 6, h.y - 4, 4);
      return;
    }
    for (let k = 0; k < d.group; k++) {
      const q = Math.max(0, Math.min(1, p * 1.25 - k * 0.07));
      const x = h.x + h.w / 2 + (1 - q) * 320 + k * 4;
      if (q < 1) this.figure(x, SHELTER_GEOM.surfaceH - 2, 5, k < d.crates);
    }
    if (d.outside) for (let k = 0; k < 2; k++) g.fillStyle(0x6b5036, 1).fillRect(h.x + h.w + 30 + k * 16, SHELTER_GEOM.surfaceH - 14, 13, 12);
    const r = this.rect(d.glowCell ?? undefined);
    if (r && p > 0.6) g.lineStyle(4, 0xf1d38a, Math.sin(((p - 0.6) / 0.4) * Math.PI)).strokeRect(r.x, r.y, r.w, r.h);
  }

  private hint(h: { x: number; y: number }): void {
    this.skipHint.setPosition(h.x + 200, 10);
  }
}
