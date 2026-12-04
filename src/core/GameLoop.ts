import { FIXED_DT, MAX_CATCHUP_STEPS, MAX_FRAME_DT } from '../config/constants';

export class GameLoop {
  private rafId: number | null = null;
  private running = false;
  private paused = false;
  private lastTimestamp = 0;
  private accumulator = 0;

  public fps = 60;
  public frameTimeMs = 16.6;
  private fpsFrames = 0;
  private fpsTimer = 0;

  constructor(
    private readonly onFixedUpdate: (dt: number) => void,
    private readonly onRender: (alpha: number) => void
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    const tick = (now: number) => {
      if (!this.running) return;
      this.step(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.accumulator = 0;
    this.lastTimestamp = performance.now();
  }

  resetDelta(): void {
    this.accumulator = 0;
    this.lastTimestamp = performance.now();
  }

  private step(now: number): void {
    const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const clampedDt = Math.min(rawDt, MAX_FRAME_DT);

    this.frameTimeMs = rawDt * 1000;
    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (!this.paused) {
      this.accumulator += clampedDt;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < MAX_CATCHUP_STEPS) {
        this.onFixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps >= MAX_CATCHUP_STEPS) {
        this.accumulator = 0;
      }
    }

    this.onRender(this.accumulator / FIXED_DT);
  }
}
