import { Footprint } from '../core/Types';

export function createEmptyFootprint(): Footprint {
  return {
    active: false,
    wx: 0,
    wy: 0,
    angle: 0,
    isLeft: false,
    surface: 'grass',
    life: 0,
    maxLife: 4.5,
    alpha: 0,
  };
}
