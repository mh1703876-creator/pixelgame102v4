import { FOOTPRINT_POOL_SIZE } from '../config/constants';
import { ObjectPool } from '../core/ObjectPool';
import { Footprint, FootprintSurface, PlayerState, TileId } from '../core/Types';
import { createEmptyFootprint } from '../entities/Footprint';
import { WorldManager } from '../world/WorldManager';

export class FootprintSystem {
  public readonly pool = new ObjectPool<Footprint>(FOOTPRINT_POOL_SIZE, createEmptyFootprint);
  private nextLeft = true;

  clear(): void {
    this.pool.releaseAll();
  }

  emitForPlayer(player: PlayerState, world: WorldManager): void {
    const tx = Math.floor(player.wx);
    const ty = Math.floor(player.wy);
    const tile = world.getTileAt(tx, ty);

    // No footprints on solid rock, bridges, floors, cobblestones, or water
    if (
      tile === TileId.DEEP_WATER ||
      tile === TileId.SHALLOW_WATER ||
      tile === TileId.WOOD_BRIDGE ||
      tile === TileId.SANDSTONE ||
      tile === TileId.COBBLESTONE ||
      tile === TileId.WOOD_FLOOR_INTERIOR ||
      tile === TileId.ICE
    ) {
      return;
    }

    const wetness = world.getWetnessAt(tx, ty);
    const snow = world.getSnowCoverAt(tx, ty);

    let surface: FootprintSurface = 'grass';
    let maxLife = 2.6;

    if (tile === TileId.SNOW || snow > 0.32) {
      surface = 'snow';
      maxLife = 6.5;
    } else if (wetness > 0.35 || tile === TileId.DIRT_PATH) {
      surface = 'mud';
      maxLife = wetness > 0.35 ? 5.2 : 3.2;
    } else if (tile === TileId.DESERT_SAND || tile === TileId.SAND_SHORE) {
      surface = 'sand';
      maxLife = 4.4;
    }

    const angle = Math.atan2(player.vy, player.vx);
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const sideOffset = (this.nextLeft ? -1 : 1) * 0.11;
    this.nextLeft = !this.nextLeft;

    const fp = this.pool.acquireOverwrite();
    fp.wx = player.wx + perpX * sideOffset;
    fp.wy = player.wy + perpY * sideOffset;
    fp.angle = angle;
    fp.isLeft = !this.nextLeft;
    fp.surface = surface;
    fp.maxLife = maxLife;
    fp.life = maxLife;
    fp.alpha = surface === 'grass' ? 0.35 : 0.72;
  }

  update(dt: number): void {
    for (const fp of this.pool.items) {
      if (!fp.active) continue;
      fp.life -= dt;
      if (fp.life <= 0) {
        fp.active = false;
        continue;
      }
      const ratio = fp.life / fp.maxLife;
      const base = fp.surface === 'grass' ? 0.35 : 0.72;
      fp.alpha = Math.max(0, Math.min(base, ratio * base * 1.4));
    }
  }
}
