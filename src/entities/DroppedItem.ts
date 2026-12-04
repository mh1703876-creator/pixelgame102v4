import { DroppedItem } from '../core/Types';

export function createEmptyDroppedItem(): DroppedItem {
  return {
    active: false,
    uid: '',
    itemId: 'wood_log',
    count: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    magnetized: false,
    blockedPickupTimer: 0,
  };
}
