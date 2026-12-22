import type Phaser from 'phaser';
import type { InputContext } from './context';
import { KeyboardInput } from './keyboardInput';
import { MouseInput } from './mouseInput';
import { TouchInput } from './touchInput';

/** Wires Phaser input events to the mouse, touch and keyboard schemes. */
export class InputRouter {
  private readonly mouse: MouseInput;
  private readonly touch: TouchInput;
  private readonly keyboard: KeyboardInput;

  constructor(scene: Phaser.Scene, ctx: InputContext) {
    this.mouse = new MouseInput(ctx);
    this.touch = new TouchInput(ctx);
    this.keyboard = new KeyboardInput(ctx, scene.input.keyboard, () => this.mouse.inspect());
    scene.input.mouse?.disableContextMenu();
    scene.input.addPointer(2); // up to three simultaneous touches

    const pick = (p: Phaser.Input.Pointer) => (p.wasTouch ? this.touch : this.mouse);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => pick(p).down(p));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => pick(p).move(p));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => pick(p).up(p));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => pick(p).up(p));
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => this.mouse.wheel(p, dy));
  }

  update(dtMs: number): void {
    this.keyboard.update(dtMs);
    this.mouse.update(dtMs);
    this.touch.update();
  }
}
