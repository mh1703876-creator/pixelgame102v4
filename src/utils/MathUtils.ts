import { CHUNK_SIZE } from '../config/constants';

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function floorDiv(n: number, d: number): number {
  return Math.floor(n / d);
}

export function posMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function worldToChunkCoord(w: number): number {
  return Math.floor(Math.floor(w) / CHUNK_SIZE);
}

export function worldToLocalCoord(w: number): number {
  return posMod(Math.floor(w), CHUNK_SIZE);
}

export function dist2D(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function distSq2D(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function angleToFacing(dx: number, dy: number): 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 'S';
  const angle = Math.atan2(dy, dx);
  const octant = Math.round((angle / (Math.PI / 4)) + 8) % 8;
  const dirs: ('E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'N' | 'NE')[] = [
    'E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE',
  ];
  return dirs[octant];
}
