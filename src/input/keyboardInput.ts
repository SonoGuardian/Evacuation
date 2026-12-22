import type Phaser from 'phaser';
import { RENDER_CONFIG } from '../render/config';
import type { InputContext } from './context';
import { isAlive } from '../sim/unit';
import { orderCycleFireMode, orderHeal, orderToggleGait, orderHold, orderSearchNearby, selectAll } from './orders';

/** Desktop hotkeys. Same actions as the HUD buttons. */
export class KeyboardInput {
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys | null;

  constructor(
    private readonly ctx: InputContext,
    keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null,
    private readonly inspect: () => void = () => {},
  ) {
    this.cursors = keyboard ? keyboard.createCursorKeys() : null;
    if (!keyboard) return;
    keyboard.addCapture('SPACE');
    keyboard.on('keydown', (e: KeyboardEvent) => this.onKey(e));
  }

  /** Continuous arrow-key panning. */
  update(dtMs: number): void {
    const c = this.cursors;
    if (!c) return;
    const v = (RENDER_CONFIG.keyboardPanSpeed * this.ctx.camera.pixelRatio * dtMs) / 1000;
    const dx = (c.left.isDown ? v : 0) - (c.right.isDown ? v : 0);
    const dy = (c.up.isDown ? v : 0) - (c.down.isDown ? v : 0);
    if (dx !== 0 || dy !== 0) this.ctx.camera.panByScreen(dx, dy);
  }

  private onKey(e: KeyboardEvent): void {
    const { controller, selection } = this.ctx;
    if (e.repeat) return;
    // Keys typed inside an open sheet or dialog (settings, help) belong to it, not to the game.
    if (e.target instanceof Element && e.target.closest('[role="dialog"], [role="alertdialog"]')) return;
    switch (e.code) {
      case 'Space':
        controller.togglePause();
        return;
      case 'KeyF':
        controller.cycleSpeed();
        return;
      case 'KeyH':
        orderHold(controller, selection);
        return;
      case 'KeyX':
        orderCycleFireMode(controller, selection);
        return;
      case 'KeyC':
        orderToggleGait(controller, selection);
        return;
      case 'KeyE':
        orderHeal(controller, selection);
        return;
      case 'KeyR':
        orderSearchNearby(controller, selection);
        return;
      case 'KeyA':
        selectAll(controller, selection);
        return;
      case 'KeyI':
        this.inspect();
        return;
      case 'KeyU': {
        const id = [...selection.selected][0] ?? controller.world.units.find(isAlive)?.id ?? null;
        this.ctx.view.sheetFor = id;
        return;
      }
      case 'Escape':
        this.ctx.view.inspect = null;
        selection.clear();
        return;
    }
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
      const unit = controller.world.units[Number(digit[1]) - 1];
      if (!unit || !isAlive(unit)) return;
      if (e.shiftKey) selection.toggle(unit.id);
      else selection.set([unit.id]);
    }
  }
}
