import type Phaser from 'phaser';
import { RENDER_CONFIG } from '../render/config';
import type { InputContext } from './context';
import { isAlive } from '../sim/unit';
import { orderCycleFireMode, orderCycleFormation, orderToggleGait, orderHold, selectAll } from './orders';

/** Desktop hotkeys. Same actions as the HUD buttons. */
export class KeyboardInput {
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys | null;

  constructor(
    private readonly ctx: InputContext,
    keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null,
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
    const v = (RENDER_CONFIG.keyboardPanSpeed * dtMs) / 1000;
    const dx = (c.left.isDown ? v : 0) - (c.right.isDown ? v : 0);
    const dy = (c.up.isDown ? v : 0) - (c.down.isDown ? v : 0);
    if (dx !== 0 || dy !== 0) this.ctx.camera.panByScreen(dx, dy);
  }

  private onKey(e: KeyboardEvent): void {
    const { controller, selection } = this.ctx;
    if (e.repeat) return;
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
      case 'KeyG':
        orderCycleFormation(controller);
        return;
      case 'KeyA':
        selectAll(controller, selection);
        return;
      case 'Escape':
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
