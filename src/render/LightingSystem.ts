export interface LightSource {
  screenX: number;
  screenY: number;
  radiusPx: number;
  color: string;
  intensity: number;
}

export class LightingSystem {
  private buffer: HTMLCanvasElement | null = null;
  private bufCtx: CanvasRenderingContext2D | null = null;

  renderLighting(
    targetCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    scale: number,
    ambient: { r: number; g: number; b: number; darkness: number },
    lights: LightSource[]
  ): void {
    if (ambient.darkness <= 0.02) {
      // Subtle warm glow around campfires/beacons even at dusk
      return;
    }

    const bw = Math.max(64, Math.floor(width * scale));
    const bh = Math.max(64, Math.floor(height * scale));

    if (!this.buffer || this.buffer.width !== bw || this.buffer.height !== bh) {
      this.buffer = document.createElement('canvas');
      this.buffer.width = bw;
      this.buffer.height = bh;
      this.bufCtx = this.buffer.getContext('2d');
    }

    const bctx = this.bufCtx;
    if (!bctx || !this.buffer) return;

    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, bw, bh);
    bctx.fillStyle = `rgba(${ambient.r}, ${ambient.g}, ${ambient.b}, ${ambient.darkness})`;
    bctx.fillRect(0, 0, bw, bh);

    // Cut out warm light pools
    bctx.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const lx = light.screenX * scale;
      const ly = light.screenY * scale;
      const rad = light.radiusPx * scale;
      const grad = bctx.createRadialGradient(lx, ly, rad * 0.1, lx, ly, rad);
      grad.addColorStop(0, `rgba(255,255,255,${light.intensity})`);
      grad.addColorStop(0.55, `rgba(255,255,255,${light.intensity * 0.55})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.arc(lx, ly, rad, 0, Math.PI * 2);
      bctx.fill();
    }

    targetCtx.save();
    targetCtx.drawImage(this.buffer, 0, 0, width, height);

    // Additive warm hue around fires/beacons
    targetCtx.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const grad = targetCtx.createRadialGradient(
        light.screenX,
        light.screenY,
        4,
        light.screenX,
        light.screenY,
        light.radiusPx * 0.72
      );
      grad.addColorStop(0, light.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(light.screenX, light.screenY, light.radiusPx * 0.72, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();
  }
}
