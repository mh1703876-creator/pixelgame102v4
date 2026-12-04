import {
  ATLAS_SCALE,
  CHUNK_SIZE,
  ELEVATION_PX,
  HALF_H,
  HALF_W,
  TILE_H,
  TILE_W,
  WATER_RECESS_DEEP,
  WATER_RECESS_SHALLOW,
} from '../config/constants';
import { ChunkData, PixelDensityMode, TileId } from '../core/Types';
import { chunkKey } from '../utils/Hash';
import { WorldManager } from '../world/WorldManager';
import { PixelSpriteAtlas } from './PixelSpriteAtlas';

export const CHUNK_CANVAS_W = CHUNK_SIZE * TILE_W;
export const CHUNK_CANVAS_H = CHUNK_SIZE * TILE_H + 136;
export const CHUNK_ORIGIN_X = CHUNK_SIZE * HALF_W;
export const CHUNK_ORIGIN_Y = 92;

interface CachedChunk {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  scale: number;
}

function isWaterTile(tile: TileId): boolean {
  return tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER;
}

export function getEffectiveSurfaceHeight(tile: TileId, baseHeight: number): number {
  if (tile === TileId.DEEP_WATER) return baseHeight + WATER_RECESS_DEEP;
  if (tile === TileId.SHALLOW_WATER) return baseHeight + WATER_RECESS_SHALLOW;
  return baseHeight;
}

export class ChunkCache {
  private cache = new Map<string, CachedChunk>();
  private densityScale = ATLAS_SCALE;

  constructor(private readonly atlas: PixelSpriteAtlas) {}

  setPixelDensity(mode: PixelDensityMode): void {
    const nextScale = mode === 'classic' ? 1 : ATLAS_SCALE;
    if (nextScale !== this.densityScale) {
      this.densityScale = nextScale;
      this.clear();
    }
  }

  getChunkCanvas(chunk: ChunkData, world?: WorldManager): HTMLCanvasElement {
    const key = chunkKey(chunk.cx, chunk.cy);
    let entry = this.cache.get(key);
    if (!entry || entry.scale !== this.densityScale) {
      const canvas = document.createElement('canvas');
      canvas.width = CHUNK_CANVAS_W * this.densityScale;
      canvas.height = CHUNK_CANVAS_H * this.densityScale;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      entry = { canvas, ctx, scale: this.densityScale };
      this.cache.set(key, entry);
      chunk.dirtyRender = true;
    }

    if (chunk.dirtyRender) {
      this.bakeChunk(chunk, entry.ctx, world, entry.scale);
      chunk.dirtyRender = false;
    }

    return entry.canvas;
  }

  private getTileAndHeightSafe(
    chunk: ChunkData,
    lx: number,
    ly: number,
    world?: WorldManager
  ): { tile: TileId; height: number } {
    if (lx >= 0 && lx < CHUNK_SIZE && ly >= 0 && ly < CHUNK_SIZE) {
      const idx = ly * CHUNK_SIZE + lx;
      const tile = chunk.tiles[idx] as TileId;
      const h = chunk.heights ? chunk.heights[idx] : 1;
      return { tile, height: h };
    }
    if (world) {
      const wx = chunk.cx * CHUNK_SIZE + lx;
      const wy = chunk.cy * CHUNK_SIZE + ly;
      const loadedTile = world.getLoadedTileAt(wx, wy);
      if (loadedTile !== null) {
        return { tile: loadedTile, height: world.getLoadedHeightAt(wx, wy) };
      }
    }
    const clampedX = Math.max(0, Math.min(CHUNK_SIZE - 1, lx));
    const clampedY = Math.max(0, Math.min(CHUNK_SIZE - 1, ly));
    const idx = clampedY * CHUNK_SIZE + clampedX;
    return {
      tile: chunk.tiles[idx] as TileId,
      height: chunk.heights ? chunk.heights[idx] : 1,
    };
  }

  private bakeChunk(chunk: ChunkData, ctx: CanvasRenderingContext2D, world?: WorldManager, scale = ATLAS_SCALE): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CHUNK_CANVAS_W * scale, CHUNK_CANVAS_H * scale);
    ctx.imageSmoothingEnabled = false;

    // Painter's order: back-to-front by (lx + ly)
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const idx = ly * CHUNK_SIZE + lx;
        const tile = chunk.tiles[idx] as TileId;
        const variant = chunk.variant[idx];
        const baseH = chunk.heights ? chunk.heights[idx] : 1;
        const rampMask = chunk.ramps ? chunk.ramps[idx] : 0;
        const decor = chunk.decor ? chunk.decor[idx] : 0;

        const effH = getEffectiveSurfaceHeight(tile, baseH);
        const nInfo = this.getTileAndHeightSafe(chunk, lx, ly - 1, world);
        const wInfo = this.getTileAndHeightSafe(chunk, lx - 1, ly, world);
        const sInfo = this.getTileAndHeightSafe(chunk, lx, ly + 1, world);
        const eInfo = this.getTileAndHeightSafe(chunk, lx + 1, ly, world);

        const nEff = getEffectiveSurfaceHeight(nInfo.tile, nInfo.height);
        const wEff = getEffectiveSurfaceHeight(wInfo.tile, wInfo.height);
        const sEff = getEffectiveSurfaceHeight(sInfo.tile, sInfo.height);
        const eEff = getEffectiveSurfaceHeight(eInfo.tile, eInfo.height);

        const dx = CHUNK_ORIGIN_X + (lx - ly) * HALF_W - HALF_W;
        const dy = CHUNK_ORIGIN_Y + (lx + ly) * HALF_H - effH * ELEVATION_PX;

        if (isWaterTile(tile)) {
          const dropN = !isWaterTile(nInfo.tile) ? Math.max(0, nEff - effH) : 0;
          const dropW = !isWaterTile(wInfo.tile) ? Math.max(0, wEff - effH) : 0;
          if (dropN > 0 || dropW > 0) {
            ctx.save();
            ctx.scale(scale, scale);
            this.atlas.drawWaterBasinRim(ctx, dx, dy, dropN, dropW);
            ctx.restore();
          }
        }

        const sprite = this.atlas.getTileSprite(tile, variant, 0);
        // Tile sprites are authored at ATLAS_SCALE (2x); draw 1:1 when scale===ATLAS_SCALE, or fit neatly
        ctx.drawImage(
          sprite,
          Math.round(dx * scale),
          Math.round(dy * scale),
          Math.round(TILE_W * scale),
          Math.round((TILE_H + 10) * scale)
        );

        // Stratified cliff walls facing camera (South-West & South-East)
        if (!isWaterTile(tile)) {
          const diffS = Math.max(0, effH - sEff);
          const diffE = Math.max(0, effH - eEff);
          if (diffS > 0.08 || diffE > 0.08) {
            ctx.save();
            ctx.scale(scale, scale);
            this.atlas.drawCliffSides(ctx, dx, dy, tile, diffS, diffE, decor);
            ctx.restore();
          }
        }

        // Ramp / Stone Stairs overlay
        if (rampMask > 0 && !isWaterTile(tile)) {
          ctx.save();
          ctx.scale(scale, scale);
          this.atlas.drawRampOverlay(ctx, dx, dy, tile, rampMask);
          ctx.restore();
        }

        // Autotile shoreline masks
        const maskBridgeSkip =
          tile === TileId.WOOD_BRIDGE || tile === TileId.DOCK_PLANK || tile === TileId.STEPPING_STONES;
        if (!isWaterTile(tile) && !maskBridgeSkip) {
          let waterMask = 0;
          if (isWaterTile(nInfo.tile)) waterMask |= 1;
          if (isWaterTile(eInfo.tile)) waterMask |= 2;
          if (isWaterTile(sInfo.tile)) waterMask |= 4;
          if (isWaterTile(wInfo.tile)) waterMask |= 8;
          if (waterMask > 0) {
            const isSnow = tile === TileId.SNOW || tile === TileId.ICE;
            const shoreSprite = this.atlas.getShorelineMaskSprite(waterMask, isSnow ? 'snow' : 'sand');
            if (shoreSprite) {
              ctx.drawImage(
                shoreSprite,
                Math.round(dx * scale),
                Math.round(dy * scale),
                Math.round(TILE_W * scale),
                Math.round((TILE_H + 10) * scale)
              );
            }
          }
        } else if (isWaterTile(tile)) {
          let landMask = 0;
          if (!isWaterTile(nInfo.tile)) landMask |= 1;
          if (!isWaterTile(eInfo.tile)) landMask |= 2;
          if (!isWaterTile(sInfo.tile)) landMask |= 4;
          if (!isWaterTile(wInfo.tile)) landMask |= 8;
          if (landMask > 0) {
            const foamSprite = this.atlas.getShorelineMaskSprite(landMask, 'foam');
            if (foamSprite) {
              ctx.drawImage(
                foamSprite,
                Math.round(dx * scale),
                Math.round(dy * scale),
                Math.round(TILE_W * scale),
                Math.round((TILE_H + 10) * scale)
              );
            }
          }
        }

        // Baked surface micro-detail (clover, wildflowers, lily pads, pebbles)
        if (decor > 0) {
          ctx.save();
          ctx.scale(scale, scale);
          this.atlas.drawGroundDecor(ctx, dx, dy, tile, decor);
          ctx.restore();
        }
      }
    }
  }

  pruneUnloaded(loadedKeys: Set<string>): void {
    for (const key of this.cache.keys()) {
      if (!loadedKeys.has(key)) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }
}
