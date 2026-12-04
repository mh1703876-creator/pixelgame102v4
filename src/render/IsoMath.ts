import { ELEVATION_PX, HALF_H, HALF_W } from '../config/constants';
import { CameraState } from '../core/Types';

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface WorldPoint {
  wx: number;
  wy: number;
}

export function worldToIsoPixels(wx: number, wy: number, wz = 0): ScreenPoint {
  return {
    x: (wx - wy) * HALF_W,
    y: (wx + wy) * HALF_H - wz * ELEVATION_PX,
  };
}

export function worldToScreen(
  wx: number,
  wy: number,
  camera: CameraState,
  canvasCenterX: number,
  canvasCenterY: number,
  wz = 0
): ScreenPoint {
  const z = camera.zoom;
  const isoX = (wx - wy) * HALF_W;
  const isoY = (wx + wy) * HALF_H - wz * ELEVATION_PX;
  return {
    x: (isoX - camera.x) * z + canvasCenterX,
    y: (isoY - camera.y) * z + canvasCenterY,
  };
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraState,
  canvasCenterX: number,
  canvasCenterY: number,
  wz = 0
): WorldPoint {
  const z = camera.zoom || 1;
  const relX = (screenX - canvasCenterX) / z + camera.x;
  const relY = (screenY - canvasCenterY) / z + camera.y + wz * ELEVATION_PX;
  return {
    wx: (relX / HALF_W + relY / HALF_H) * 0.5,
    wy: (relY / HALF_H - relX / HALF_W) * 0.5,
  };
}

export function screenToWorldAtElevation(
  screenX: number,
  screenY: number,
  camera: CameraState,
  canvasCenterX: number,
  canvasCenterY: number,
  getHeightAt: (tx: number, ty: number) => number,
  fallbackWz = 1
): WorldPoint {
  for (let h = 4; h >= -1; h--) {
    const pt = screenToWorld(screenX, screenY, camera, canvasCenterX, canvasCenterY, h);
    const tx = Math.floor(pt.wx);
    const ty = Math.floor(pt.wy);
    const tileH = getHeightAt(tx, ty);
    if (tileH === h || (h === -1 && tileH <= 0)) {
      return pt;
    }
  }
  return screenToWorld(screenX, screenY, camera, canvasCenterX, canvasCenterY, fallbackWz);
}
