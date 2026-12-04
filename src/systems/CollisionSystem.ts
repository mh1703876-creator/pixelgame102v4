import { PLAYER_COLLISION_RADIUS } from '../config/constants';
import { WorldQueries } from '../world/WorldQueries';

export class CollisionSystem {
  constructor(private readonly queries: WorldQueries) {}

  moveWithSlide(
    wx: number,
    wy: number,
    dx: number,
    dy: number,
    radius = PLAYER_COLLISION_RADIUS,
    allowWater = true,
    isJumping = false
  ): { wx: number; wy: number; collided: boolean; blockedReason: 'none' | 'need_jump' | 'too_steep' } {
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) return { wx, wy, collided: false, blockedReason: 'none' };

    const maxStep = 0.14;
    const steps = Math.max(1, Math.ceil(dist / maxStep));
    const stepX = dx / steps;
    const stepY = dy / steps;

    let curX = wx;
    let curY = wy;
    let collided = false;
    let blockedReason: 'none' | 'need_jump' | 'too_steep' = 'none';

    for (let i = 0; i < steps; i++) {
      const nextX = curX + stepX;
      const xStep = this.queries.canStepBetween(curX, curY, nextX, curY, isJumping);
      if (!this.queries.isPositionBlocked(nextX, curY, radius, allowWater) && xStep.allowed) {
        curX = nextX;
      } else {
        collided = true;
        if (xStep.blockedReason !== 'none') blockedReason = xStep.blockedReason;
      }

      const nextY = curY + stepY;
      const yStep = this.queries.canStepBetween(curX, curY, curX, nextY, isJumping);
      if (!this.queries.isPositionBlocked(curX, nextY, radius, allowWater) && yStep.allowed) {
        curY = nextY;
      } else {
        collided = true;
        if (yStep.blockedReason !== 'none') blockedReason = yStep.blockedReason;
      }
    }

    return { wx: curX, wy: curY, collided, blockedReason };
  }
}
