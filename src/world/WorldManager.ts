import { byteToBiomeId } from '../config/biomes';
import {
  ACTIVE_CHUNK_RADIUS,
  CHUNK_SIZE,
  RETENTION_CHUNK_RADIUS,
} from '../config/constants';
import { EventBus } from '../core/EventBus';
import { SpatialGrid } from '../core/SpatialGrid';
import {
  BiomeId,
  ChunkData,
  LandmarkData,
  ResourceNode,
  SerializedChunkMod,
  TileId,
  VillageData,
  VillagerEntity,
  WorldGenPreset,
  WorldStructure,
} from '../core/Types';
import { chunkKey } from '../utils/Hash';
import { worldToChunkCoord, worldToLocalCoord } from '../utils/MathUtils';
import { ChunkGenerator } from './ChunkGenerator';
import { setChunkHeight, setChunkTile } from './Chunk';

export class WorldManager {
  public readonly chunks = new Map<string, ChunkData>();
  public readonly modifiedCache = new Map<string, SerializedChunkMod>();
  public readonly structures = new Map<string, WorldStructure>();
  public readonly nodeGrid = new SpatialGrid<ResourceNode>(4);
  public readonly structureGrid = new SpatialGrid<WorldStructure>(4);
  public readonly landmarks = new Map<string, LandmarkData>();
  public readonly villages = new Map<string, VillageData>();
  public villagers: VillagerEntity[] = [];
  public worldPreset: WorldGenPreset = 'classic';

  private generator: ChunkGenerator;
  private generationQueue: { cx: number; cy: number; distSq: number }[] = [];
  private queuedKeys = new Set<string>();
  private lastCenterCx = Number.NaN;
  private lastCenterCy = Number.NaN;

  constructor(
    public seed: number,
    private readonly events: EventBus,
    preset: WorldGenPreset = 'classic'
  ) {
    this.worldPreset = preset;
    this.generator = new ChunkGenerator(seed, preset);
  }

  reset(newSeed: number, preset: WorldGenPreset = this.worldPreset): void {
    this.seed = newSeed;
    this.worldPreset = preset;
    this.generator = new ChunkGenerator(newSeed, preset);
    this.chunks.clear();
    this.modifiedCache.clear();
    this.structures.clear();
    this.nodeGrid.clear();
    this.structureGrid.clear();
    this.landmarks.clear();
    this.villages.clear();
    this.villagers = [];
    this.generationQueue = [];
    this.queuedKeys.clear();
    this.lastCenterCx = Number.NaN;
    this.lastCenterCy = Number.NaN;
  }

  ensureSpawnRegionLoaded(): void {
    for (let cy = -1; cy <= 1; cy++) {
      for (let cx = -1; cx <= 1; cx++) {
        this.getOrGenerateChunkSync(cx, cy);
      }
    }
  }

  updateStreaming(playerWx: number, playerWy: number, maxPerFrame = 1): void {
    const centerCx = worldToChunkCoord(playerWx);
    const centerCy = worldToChunkCoord(playerWy);

    if (centerCx !== this.lastCenterCx || centerCy !== this.lastCenterCy) {
      this.lastCenterCx = centerCx;
      this.lastCenterCy = centerCy;
      this.rebuildQueue(centerCx, centerCy);
      this.unloadDistantChunks(centerCx, centerCy);
    }

    let generatedCount = 0;
    while (this.generationQueue.length > 0 && generatedCount < maxPerFrame) {
      const next = this.generationQueue.shift();
      if (!next) break;
      const key = chunkKey(next.cx, next.cy);
      this.queuedKeys.delete(key);
      if (!this.chunks.has(key)) {
        this.getOrGenerateChunkSync(next.cx, next.cy);
        generatedCount++;
      }
    }
  }

  private rebuildQueue(centerCx: number, centerCy: number): void {
    this.generationQueue = [];
    this.queuedKeys.clear();

    for (let dy = -ACTIVE_CHUNK_RADIUS; dy <= ACTIVE_CHUNK_RADIUS; dy++) {
      for (let dx = -ACTIVE_CHUNK_RADIUS; dx <= ACTIVE_CHUNK_RADIUS; dx++) {
        const cx = centerCx + dx;
        const cy = centerCy + dy;
        const key = chunkKey(cx, cy);
        if (!this.chunks.has(key) && !this.queuedKeys.has(key)) {
          this.generationQueue.push({ cx, cy, distSq: dx * dx + dy * dy });
          this.queuedKeys.add(key);
        }
      }
    }

    this.generationQueue.sort((a, b) => a.distSq - b.distSq);
  }

  private unloadDistantChunks(centerCx: number, centerCy: number): void {
    for (const [key, chunk] of this.chunks.entries()) {
      const dx = Math.abs(chunk.cx - centerCx);
      const dy = Math.abs(chunk.cy - centerCy);
      if (dx > RETENTION_CHUNK_RADIUS || dy > RETENTION_CHUNK_RADIUS) {
        if (chunk.modified) {
          this.modifiedCache.set(key, this.serializeChunk(chunk));
        }
        for (const node of chunk.nodes.values()) {
          this.nodeGrid.remove(node.uid);
        }
        this.chunks.delete(key);
      }
    }
  }

  getOrGenerateChunkSync(cx: number, cy: number): ChunkData {
    const key = chunkKey(cx, cy);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const { chunk, villageBundle, extraStructures } = this.generator.generateChunkWithExtras(cx, cy);

    if (villageBundle && !this.villages.has(villageBundle.village.uid)) {
      this.villages.set(villageBundle.village.uid, villageBundle.village);
      for (const s of villageBundle.structures) {
        if (!this.structures.has(s.uid)) {
          this.structures.set(s.uid, s);
          this.structureGrid.insert(s);
          chunk.structureUids.add(s.uid);
        }
      }
      for (const npc of villageBundle.villagers) {
        if (!this.villagers.some((v) => v.uid === npc.uid)) {
          this.villagers.push(npc);
        }
      }
    }

    for (const s of extraStructures) {
      if (!this.structures.has(s.uid)) {
        this.structures.set(s.uid, s);
        this.structureGrid.insert(s);
        chunk.structureUids.add(s.uid);
      }
    }

    const mod = this.modifiedCache.get(key);
    if (mod) {
      chunk.tiles.set(mod.tiles);
      if (mod.heights) chunk.heights.set(mod.heights);
      if (mod.ramps) chunk.ramps.set(mod.ramps);
      if (mod.decor) chunk.decor.set(mod.decor);
      chunk.wetness.set(mod.wetness);
      chunk.snowCover.set(mod.snowCover);
      chunk.nodes.clear();
      for (const n of mod.nodes) {
        chunk.nodes.set(n.uid, { ...n });
      }
      if (mod.landmark) {
        chunk.landmark = { ...mod.landmark };
      }
      chunk.lastSimTime = mod.lastSimTime;
      chunk.modified = true;
      chunk.dirtyRender = true;
    }

    for (const node of chunk.nodes.values()) {
      this.nodeGrid.insert(node);
    }

    for (const struct of this.structures.values()) {
      if (worldToChunkCoord(struct.wx) === cx && worldToChunkCoord(struct.wy) === cy) {
        chunk.structureUids.add(struct.uid);
      }
    }

    if (chunk.landmark) {
      this.landmarks.set(chunk.landmark.uid, chunk.landmark);
    }

    const neighbors = [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ];
    for (const [nx, ny] of neighbors) {
      const nb = this.chunks.get(chunkKey(nx, ny));
      if (nb) nb.dirtyRender = true;
    }

    this.chunks.set(key, chunk);
    return chunk;
  }

  getChunkIfLoaded(cx: number, cy: number): ChunkData | undefined {
    return this.chunks.get(chunkKey(cx, cy));
  }

  getLoadedTileAt(tx: number, ty: number): TileId | null {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const chunk = this.chunks.get(chunkKey(cx, cy));
    if (!chunk) return null;
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    return chunk.tiles[ly * CHUNK_SIZE + lx] as TileId;
  }

  getLoadedHeightAt(wx: number, wy: number): number {
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const chunk = this.chunks.get(chunkKey(cx, cy));
    if (!chunk) return 1;
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    return chunk.heights ? chunk.heights[ly * CHUNK_SIZE + lx] : 1;
  }

  getHeightAt(tx: number, ty: number): number {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    return chunk.heights ? chunk.heights[ly * CHUNK_SIZE + lx] : 1;
  }

  getRampAt(tx: number, ty: number): number {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    return chunk.ramps ? chunk.ramps[ly * CHUNK_SIZE + lx] : 0;
  }

  setHeightAt(tx: number, ty: number, height: number): void {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    setChunkHeight(chunk, lx, ly, height);
  }

  setRampAt(tx: number, ty: number, rampMask: number): void {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    chunk.ramps[ly * CHUNK_SIZE + lx] = rampMask;
    chunk.modified = true;
    chunk.dirtyRender = true;
  }

  getTileAt(tx: number, ty: number): TileId {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    return chunk.tiles[ly * CHUNK_SIZE + lx] as TileId;
  }

  setTileAt(tx: number, ty: number, tile: TileId): void {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    setChunkTile(chunk, lx, ly, tile);
  }

  getBiomeAt(tx: number, ty: number): BiomeId {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getOrGenerateChunkSync(cx, cy);
    return byteToBiomeId(chunk.biomes[ly * CHUNK_SIZE + lx]);
  }

  getWetnessAt(tx: number, ty: number): number {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getChunkIfLoaded(cx, cy);
    if (!chunk) return 0;
    return chunk.wetness[ly * CHUNK_SIZE + lx];
  }

  getSnowCoverAt(tx: number, ty: number): number {
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const chunk = this.getChunkIfLoaded(cx, cy);
    if (!chunk) return 0;
    return chunk.snowCover[ly * CHUNK_SIZE + lx];
  }

  addStructure(struct: WorldStructure): void {
    this.structures.set(struct.uid, struct);
    this.structureGrid.insert(struct);
    const cx = worldToChunkCoord(struct.wx);
    const cy = worldToChunkCoord(struct.wy);
    const chunk = this.getChunkIfLoaded(cx, cy);
    if (chunk) {
      chunk.structureUids.add(struct.uid);
      chunk.modified = true;
    }
    this.events.emit('structure:placed', {
      kind: struct.kind,
      wx: struct.wx,
      wy: struct.wy,
    });
  }

  removeStructure(uid: string): void {
    const struct = this.structures.get(uid);
    if (!struct) return;
    this.structures.delete(uid);
    this.structureGrid.remove(uid);
    const cx = worldToChunkCoord(struct.wx);
    const cy = worldToChunkCoord(struct.wy);
    const chunk = this.getChunkIfLoaded(cx, cy);
    if (chunk) {
      chunk.structureUids.delete(uid);
      chunk.modified = true;
    }
  }

  markNodeModified(node: ResourceNode): void {
    const cx = worldToChunkCoord(node.wx);
    const cy = worldToChunkCoord(node.wy);
    const chunk = this.getChunkIfLoaded(cx, cy);
    if (chunk) {
      chunk.modified = true;
    }
  }

  queryNodes(wx: number, wy: number, radius: number): ResourceNode[] {
    return this.nodeGrid.queryRadius(wx, wy, radius);
  }

  queryStructures(wx: number, wy: number, radius: number): WorldStructure[] {
    return this.structureGrid.queryRadius(wx, wy, radius);
  }

  getQueueLength(): number {
    return this.generationQueue.length;
  }

  getTotalLoadedNodes(): number {
    let total = 0;
    for (const chunk of this.chunks.values()) {
      total += chunk.nodes.size;
    }
    return total;
  }

  serializeChunk(chunk: ChunkData): SerializedChunkMod {
    return {
      cx: chunk.cx,
      cy: chunk.cy,
      tiles: Array.from(chunk.tiles),
      heights: Array.from(chunk.heights),
      ramps: Array.from(chunk.ramps),
      decor: Array.from(chunk.decor),
      wetness: Array.from(chunk.wetness),
      snowCover: Array.from(chunk.snowCover),
      nodes: Array.from(chunk.nodes.values()).map((n) => ({ ...n })),
      landmark: chunk.landmark ? { ...chunk.landmark } : undefined,
      lastSimTime: chunk.lastSimTime,
    };
  }

  exportModifiedChunks(): SerializedChunkMod[] {
    for (const [key, chunk] of this.chunks.entries()) {
      if (chunk.modified) {
        this.modifiedCache.set(key, this.serializeChunk(chunk));
      }
    }
    return Array.from(this.modifiedCache.values());
  }

  importSavedState(
    seed: number,
    modifiedChunks: SerializedChunkMod[],
    structures: WorldStructure[],
    villages: VillageData[] = [],
    villagers: VillagerEntity[] = [],
    preset: WorldGenPreset = 'classic'
  ): void {
    this.reset(seed, preset);
    for (const mod of modifiedChunks) {
      this.modifiedCache.set(chunkKey(mod.cx, mod.cy), mod);
    }
    for (const s of structures) {
      this.structures.set(s.uid, s);
      this.structureGrid.insert(s);
    }
    for (const v of villages) {
      this.villages.set(v.uid, v);
    }
    if (villagers.length > 0) {
      this.villagers = villagers.map((npc) => ({
        ...npc,
        offers: npc.offers.map((o) => ({ ...o })),
      }));
    }
  }
}
