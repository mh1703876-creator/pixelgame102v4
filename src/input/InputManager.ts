import { CameraState, InputState } from '../core/Types';
import { screenToWorld } from '../render/IsoMath';
import { KeyboardControls } from './KeyboardControls';
import { TouchControls } from './TouchControls';

export class InputManager {
  public readonly keyboard = new KeyboardControls();
  public readonly touch = new TouchControls();

  private pointerWorldX: number | null = null;
  private pointerWorldY: number | null = null;
  private pointerTapped = false;
  private hotbarSelectIndex: number | null = null;

  private canvas: HTMLCanvasElement | null = null;
  private getCamera: (() => CameraState) | null = null;
  private getViewport: (() => { width: number; height: number }) | null = null;
  private onZoomDelta: ((delta: number) => void) | null = null;
  private onFirstInteraction: (() => void) | null = null;

  attachCanvas(
    canvas: HTMLCanvasElement,
    getCamera: () => CameraState,
    getViewport: () => { width: number; height: number },
    onZoomDelta: (delta: number) => void,
    onFirstInteraction: () => void
  ): void {
    this.canvas = canvas;
    this.getCamera = getCamera;
    this.getViewport = getViewport;
    this.onZoomDelta = onZoomDelta;
    this.onFirstInteraction = onFirstInteraction;

    canvas.addEventListener('pointerdown', (e) => {
      onFirstInteraction();
      if (e.button === 0 && this.getCamera && this.getViewport) {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const vp = this.getViewport();
        const w = screenToWorld(sx, sy, this.getCamera(), vp.width * 0.5, vp.height * 0.5);
        this.pointerWorldX = w.wx;
        this.pointerWorldY = w.wy;
        this.pointerTapped = true;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.getCamera || !this.getViewport) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const vp = this.getViewport();
      const w = screenToWorld(sx, sy, this.getCamera(), vp.width * 0.5, vp.height * 0.5);
      this.pointerWorldX = w.wx;
      this.pointerWorldY = w.wy;
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.onZoomDelta?.(e.deltaY > 0 ? -0.1 : 0.1);
      },
      { passive: false }
    );
  }

  queueHotbarSelect(index: number): void {
    this.hotbarSelectIndex = index;
    this.onFirstInteraction?.();
  }

  sample(): InputState {
    const kbMove = this.keyboard.getMoveVector();
    const touchMove = this.touch.getMoveVector();
    const touchFlags = this.touch.consumeFlags();

    const moveX = Math.abs(touchMove.x) > Math.abs(kbMove.x) ? touchMove.x : kbMove.x;
    const moveY = Math.abs(touchMove.y) > Math.abs(kbMove.y) ? touchMove.y : kbMove.y;

    const kbJump = this.keyboard.wasPressed('Space') || this.keyboard.wasPressed('KeyV');
    const kbAction = this.keyboard.wasPressed('KeyE') || this.keyboard.wasPressed('Enter');
    const kbActionHeld = this.keyboard.isDown('KeyE') || this.keyboard.isDown('Enter');
    const kbSecondary = this.keyboard.wasPressed('KeyF') || this.keyboard.wasPressed('KeyG');
    const kbRotate = this.keyboard.wasPressed('KeyR');
    const kbBuild = this.keyboard.wasPressed('KeyB');
    const kbCancel = this.keyboard.wasPressed('KeyQ');
    const kbHotbar = this.keyboard.getHotbarPressed();

    const state: InputState = {
      moveX,
      moveY,
      sprint: this.keyboard.isSprinting() || this.touch.sprintHeld,
      jumpPressed: kbJump || touchFlags.jump,
      actionPressed: kbAction || touchFlags.action,
      actionHeld: kbActionHeld || this.touch.actionHeld,
      secondaryPressed: kbSecondary || touchFlags.secondary,
      buildTogglePressed: kbBuild || touchFlags.build,
      rotatePressed: kbRotate,
      cancelPressed: kbCancel || touchFlags.cancel,
      hotbarSelectIndex: this.hotbarSelectIndex ?? kbHotbar,
      pointerWorldX: this.pointerWorldX,
      pointerWorldY: this.pointerWorldY,
      pointerTapped: this.pointerTapped,
    };

    this.hotbarSelectIndex = null;
    this.pointerTapped = false;
    this.keyboard.endFrame();
    return state;
  }

  destroy(): void {
    this.keyboard.destroy();
    if (this.canvas) {
      this.canvas = null;
    }
  }
}
