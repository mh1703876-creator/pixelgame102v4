import { CHUNK_SIZE } from '../config/constants';
import { ChunkData, LandmarkData, ResourceNode, TileId } from '../core/Types';

export function createEmptyChunk(cx: number, cy: number): ChunkData {
  const total = CHUNK_SIZE * CHUNK_SIZE;
  const heights = new Int8Array(total);
  heights.fill(1);
  return {
    cx,
    cy,
    tiles: new Uint8Array(total),
    biomes: new Uint8Array(total),
    heights,
    ramps: new Uint8Array(total),
    variant: new Uint8Array(total),
    decor: new Uint8Array(total),
    wetness: new Float32Array(total),
    snowCover: new Float32Array(total),
    nodes: new Map<string, ResourceNode>(),
    structureUids: new Set<string>(),
    landmark: undefined,
    dirtyRender: true,
    modified: false,
    lastSimTime: 0,
    generated: false,
  };
}

export function getChunkTile(chunk: ChunkData, lx: number, ly: number): TileId {
  return chunk.tiles[ly * CHUNK_SIZE + lx] as TileId;
}

export function setChunkTile(chunk: ChunkData, lx: number, ly: number, tile: TileId): void {
  const idx = ly * CHUNK_SIZE + lx;
  if (chunk.tiles[idx] !== tile) {
    chunk.tiles[idx] = tile;
    chunk.dirtyRender = true;
    chunk.modified = true;
  }
}

export function getChunkHeight(chunk: ChunkData, lx: number, ly: number): number {
  return chunk.heights[ly * CHUNK_SIZE + lx] ?? 1;
}

export function setChunkHeight(chunk: ChunkData, lx: number, ly: number, height: number): void {
  const idx = ly * CHUNK_SIZE + lx;
  const clamped = Math.max(-1, Math.min(4, Math.round(height)));
  if (chunk.heights[idx] !== clamped) {
    chunk.heights[idx] = clamped;
    chunk.dirtyRender = true;
    chunk.modified = true;
  }
}

export function getChunkRamp(chunk: ChunkData, lx: number, ly: number): number {
  return chunk.ramps[ly * CHUNK_SIZE + lx] ?? 0;
}

export function setChunkRamp(chunk: ChunkData, lx: number, ly: number, rampMask: number): void {
  const idx = ly * CHUNK_SIZE + lx;
  if (chunk.ramps[idx] !== rampMask) {
    chunk.ramps[idx] = rampMask;
    chunk.dirtyRender = true;
    chunk.modified = true;
  }
}

export function getChunkDecor(chunk: ChunkData, lx: number, ly: number): number {
  return chunk.decor[ly * CHUNK_SIZE + lx] ?? 0;
}

export function setChunkDecor(chunk: ChunkData, lx: number, ly: number, decor: number): void {
  const idx = ly * CHUNK_SIZE + lx;
  if (chunk.decor[idx] !== decor) {
    chunk.decor[idx] = decor;
    chunk.dirtyRender = true;
    chunk.modified = true;
  }
}

export function applyLandmarkToChunk(chunk: ChunkData, landmark: LandmarkData): void {
  chunk.landmark = landmark;
  chunk.modified = true;
}
