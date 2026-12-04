import { Particle } from '../core/Types';

export function createEmptyParticle(): Particle {
  return {
    active: false,
    kind: 'chip',
    wx: 0,
    wy: 0,
    wz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 3,
    color: '#ffffff',
    alpha: 1,
  };
}
