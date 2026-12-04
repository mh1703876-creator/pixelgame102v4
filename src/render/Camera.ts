import { CameraState } from '../core/Types';
import { clamp, lerp } from '../utils/MathUtils';
import { worldToIsoPixels } from './IsoMath';

export class Camera {
  public readonly state: CameraState;
  private isMobile: boolean;

  constructor(isMobile: boolean) {
    this.isMobile = isMobile;
    this.state = {
      x: 0,
      y: 0,
      zoom: isMobile ? 1.15 : 1.28,
      minZoom: isMobile ? 0.78 : 0.72,
      maxZoom: isMobile ? 1.9 : 2.15,
      targetX: 0,
      targetY: 0,
      shakeIntensity: 0,
      shakeTimer: 0,
    };
  }

  snapTo(wx: number, wy: number, wz = 1): void {
    const iso = worldToIsoPixels(wx, wy, wz);
    this.state.x = iso.x;
    this.state.y = iso.y;
    this.state.targetX = iso.x;
    this.state.targetY = iso.y;
  }

  follow(wx: number, wy: number, dt: number, wz = 1): void {
    const iso = worldToIsoPixels(wx, wy, wz);
    this.state.targetX = iso.x;
    this.state.targetY = iso.y;
    const factor = 1 - Math.exp(-10 * dt);
    this.state.x = lerp(this.state.x, this.state.targetX, factor);
    this.state.y = lerp(this.state.y, this.state.targetY, factor);

    if (this.state.shakeTimer > 0) {
      this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
      if (this.state.shakeTimer === 0) {
        this.state.shakeIntensity = 0;
      }
    }
  }

  shake(intensity: number, duration = 0.14): void {
    this.state.shakeIntensity = Math.max(this.state.shakeIntensity, intensity);
    this.state.shakeTimer = Math.max(this.state.shakeTimer, duration);
  }

  adjustZoom(delta: number): void {
    this.state.zoom = clamp(this.state.zoom + delta, this.state.minZoom, this.state.maxZoom);
  }

  setZoom(zoom: number): void {
    this.state.zoom = clamp(zoom, this.state.minZoom, this.state.maxZoom);
  }

  setZoomPreset(preset: 'close' | 'normal' | 'wide'): void {
    const base = this.isMobile ? 1.15 : 1.28;
    if (preset === 'close') {
      this.setZoom(base * 1.32);
    } else if (preset === 'wide') {
      this.setZoom(base * 0.78);
    } else {
      this.setZoom(base);
    }
  }

  getShakeOffset(time: number): { ox: number; oy: number } {
    if (this.state.shakeTimer <= 0 || this.state.shakeIntensity <= 0) {
      return { ox: 0, oy: 0 };
    }
    const ox = Math.sin(time * 95) * this.state.shakeIntensity;
    const oy = Math.cos(time * 115) * this.state.shakeIntensity * 0.6;
    return { ox, oy };
  }
}
