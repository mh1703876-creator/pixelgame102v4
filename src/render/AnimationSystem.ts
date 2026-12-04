import { PlayerState } from '../core/Types';

export class AnimationSystem {
  public elapsed = 0;

  update(dt: number, player: PlayerState): void {
    this.elapsed += dt;
    player.animTime += dt;

    if (player.deathTimer > 0) {
      player.animState = 'death';
    } else if (player.hurtTimer > 0) {
      player.animState = 'hurt';
    } else if (player.actionTimer > 0) {
      if (player.equippedTool === 'axe') player.animState = 'chop';
      else if (player.equippedTool === 'pickaxe') player.animState = 'mine';
      else if (player.equippedTool === 'rod') player.animState = 'fish';
      else player.animState = 'gather';
    } else if (player.isJumping) {
      player.animState = 'jump';
    } else if (player.isSwimming && !player.ridingRaft) {
      player.animState = 'swim';
    } else if (player.isMoving) {
      player.animState = player.isSprinting ? 'sprint' : 'walk';
    } else {
      player.animState = 'idle';
    }
  }

  getWaterFrame(): number {
    return Math.floor(this.elapsed * 3.5) % 4;
  }

  getFireFrame(): number {
    return Math.floor(this.elapsed * 8) % 4;
  }

  getSwayOffset(seedOffset: number): number {
    return Math.sin(this.elapsed * 2.1 + seedOffset) * 1.1;
  }
}
