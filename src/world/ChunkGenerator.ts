import { biomeIdToByte, byteToBiomeId } from '../config/biomes';
import { CHUNK_SIZE } from '../config/constants';
import { BiomeId, ChunkData, NodeKind, TileId, WorldGenPreset, WorldStructure } from '../core/Types';
import { createResourceNode } from '../entities/ResourceNode';
import { createStructure } from '../entities/Structure';
import { hashFloat } from '../utils/Hash';
import { BiomeGenerator, SubRegionKind } from './BiomeGenerator';
import { createEmptyChunk } from './Chunk';
import { LandmarkGenerator } from './LandmarkGenerator';
import { GeneratedVillageBundle, VillageGenerator } from './VillageGenerator';

export interface ChunkGenerationResult {
  chunk: ChunkData;
  villageBundle: GeneratedVillageBundle | null;
  extraStructures: WorldStructure[];
}

function isWater(tile: TileId): boolean {
  return tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER;
}

export class ChunkGenerator {
  private readonly biomeGen: BiomeGenerator;
  private readonly landmarkGen: LandmarkGenerator;
  private readonly villageGen: VillageGenerator;

  constructor(private readonly seed: number, preset: WorldGenPreset = 'classic') {
    this.biomeGen = new BiomeGenerator(seed, preset);
    this.landmarkGen = new LandmarkGenerator(seed);
    this.villageGen = new VillageGenerator(seed);
  }

  generateChunkWithExtras(cx: number, cy: number): ChunkGenerationResult {
    const chunk = createEmptyChunk(cx, cy);
    const baseWx = cx * CHUNK_SIZE;
    const baseWy = cy * CHUNK_SIZE;

    const biomeCounts: Record<BiomeId, number> = {
      NORMAL: 0,
      JUNGLE: 0,
      DESERT: 0,
      SNOW: 0,
      SWAMP: 0,
      SAVANNA: 0,
      TAIGA: 0,
    };
    const subRegions: SubRegionKind[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
    const isPaths: boolean[] = new Array(CHUNK_SIZE * CHUNK_SIZE);

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const tx = baseWx + lx;
        const ty = baseWy + ly;
        const sample = this.biomeGen.sample(tx, ty);
        const idx = ly * CHUNK_SIZE + lx;

        chunk.tiles[idx] = sample.tile;
        chunk.biomes[idx] = biomeIdToByte(sample.biome);
        chunk.heights[idx] = sample.heightTier;
        chunk.variant[idx] = Math.floor(hashFloat(this.seed, tx, ty, 77) * 4);
        chunk.wetness[idx] = isWater(sample.tile) || sample.tile === TileId.MINI_POND_GRASS
          ? 1
          : sample.biome === 'SWAMP'
            ? 0.55
            : 0.1;
        chunk.snowCover[idx] = sample.biome === 'SNOW' && sample.tile === TileId.SNOW ? 0.65 : 0;

        // Ground floral, clover & lily pad decor
        const decorRoll = hashFloat(this.seed, tx, ty, 209);
        if (sample.tile === TileId.SHALLOW_WATER && decorRoll < 0.14) {
          chunk.decor[idx] = 1;
        } else if (!isWater(sample.tile) && sample.tile !== TileId.LAVA_CRUST && decorRoll < 0.28) {
          chunk.decor[idx] = 1 + (Math.floor(decorRoll * 16) % 3);
        }

        subRegions[idx] = sample.subRegion;
        isPaths[idx] = sample.isPath;
        biomeCounts[sample.biome]++;
      }
    }

    let dominantBiome: BiomeId = 'NORMAL';
    let maxCount = biomeCounts.NORMAL;
    (['JUNGLE', 'DESERT', 'SNOW', 'SWAMP', 'SAVANNA', 'TAIGA'] as BiomeId[]).forEach((b) => {
      if (biomeCounts[b] > maxCount) {
        maxCount = biomeCounts[b];
        dominantBiome = b;
      }
    });

    const villageBundle = this.villageGen.tryBuildVillageInChunk(chunk, dominantBiome);
    const extraStructures: WorldStructure[] = [];

    // Multi-tile Shrine Courtyard & Ruin Architecture around Landmarks
    if (!villageBundle) {
      const landmark = this.landmarkGen.tryGenerateLandmark(cx, cy, dominantBiome, (lx, ly) => {
        const tile = chunk.tiles[ly * CHUNK_SIZE + lx] as TileId;
        return (
          !isWater(tile) &&
          tile !== TileId.SAND_SHORE &&
          tile !== TileId.DIRT_PATH &&
          tile !== TileId.STONE_STAIRS &&
          tile !== TileId.COBBLESTONE &&
          tile !== TileId.LAVA_CRUST
        );
      });
      if (landmark) {
        chunk.landmark = landmark;
        this.decorateLandmarkCourtyard(chunk, landmark.wx - baseWx, landmark.wy - baseWy, extraStructures);
      }
    }

    // Ramp, Stone Stairs & Cliff Alcove Cave Solver
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const idx = ly * CHUNK_SIZE + lx;
        const tile = chunk.tiles[idx] as TileId;
        if (isWater(tile) || tile === TileId.LAVA_CRUST) continue;
        const h = chunk.heights[idx];

        let rampMask = 0;
        let maxDropFacingCamera = 0;
        const checkDir = (nx: number, ny: number, bit: number, facesCamera: boolean) => {
          const nh =
            nx >= 0 && nx < CHUNK_SIZE && ny >= 0 && ny < CHUNK_SIZE
              ? chunk.heights[ny * CHUNK_SIZE + nx]
              : this.biomeGen.sample(baseWx + nx, baseWy + ny).heightTier;
          if (nh === h - 1) rampMask |= bit;
          if (facesCamera && h - nh > maxDropFacingCamera) {
            maxDropFacingCamera = h - nh;
          }
        };

        checkDir(lx, ly - 1, 1, false);
        checkDir(lx + 1, ly, 2, true);
        checkDir(lx, ly + 1, 4, true);
        checkDir(lx - 1, ly, 8, false);

        const tx = baseWx + lx;
        const ty = baseWy + ly;

        if (rampMask > 0) {
          const isStarterStair =
            (tx === -5 && ty === -4) ||
            (tx === -4 && ty === -4) ||
            (tx === -6 && ty === -6);
          const rampRoll = hashFloat(this.seed, tx, ty, 444);
          if (isStarterStair || isPaths[idx] || rampRoll < 0.36 || ((tx + ty) & 3) === 0) {
            chunk.ramps[idx] = rampMask;
            if (isPaths[idx] || isStarterStair || tile === TileId.CRACKED_SLATE) {
              chunk.tiles[idx] = TileId.STONE_STAIRS;
            }
          }
        }

        // Cliff wall vines & dark cave alcoves on dramatic drops
        if (maxDropFacingCamera >= 1 && chunk.ramps[idx] === 0) {
          const cliffRoll = hashFloat(this.seed, tx, ty, 517);
          if (maxDropFacingCamera >= 2 && cliffRoll < 0.28) {
            chunk.decor[idx] |= 16; // Cave alcove
          } else if (cliffRoll < 0.55) {
            chunk.decor[idx] |= 8; // Hanging cliff vines
          }
        }
      }
    }

    // Per-tile organic flora, mushrooms, crystals & submerged boulders
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const tx = baseWx + lx;
        const ty = baseWy + ly;
        const idx = ly * CHUNK_SIZE + lx;
        const tile = chunk.tiles[idx] as TileId;
        const heightTier = chunk.heights[idx];

        const distFromSpawn = Math.sqrt(tx * tx + ty * ty);
        if (distFromSpawn < 3.2) continue;

        if (
          villageBundle &&
          Math.hypot(tx + 0.5 - villageBundle.village.centerWx, ty + 0.5 - villageBundle.village.centerWy) <= 7.2
        ) {
          continue;
        }
        if (chunk.landmark && Math.abs(tx - chunk.landmark.wx) <= 2 && Math.abs(ty - chunk.landmark.wy) <= 2) {
          continue;
        }

        // Aquatic lily pads, lotuses, reeds & mossy submerged boulders inside shallow water
        const biome = byteToBiomeId(chunk.biomes[idx]);
        if (tile === TileId.SHALLOW_WATER) {
          const wRoll = hashFloat(this.seed, tx, ty, 333);
          if (wRoll < 0.032) {
            chunk.nodes.set(`node_${tx}_${ty}`, createResourceNode(`node_${tx}_${ty}`, 'submerged_boulder', tx + 0.5, ty + 0.5));
          } else if ((biome === 'SWAMP' || biome === 'JUNGLE' || biome === 'NORMAL') && wRoll < 0.11) {
            const kind: NodeKind = wRoll < 0.055 ? 'lily_pad' : wRoll < 0.082 ? 'lotus_cluster' : 'reeds';
            chunk.nodes.set(`node_${tx}_${ty}`, createResourceNode(`node_${tx}_${ty}`, kind, tx + 0.5, ty + 0.5));
          }
          continue;
        }
        if (
          tile === TileId.DEEP_WATER ||
          tile === TileId.LAVA_CRUST ||
          tile === TileId.MINI_POND_GRASS ||
          tile === TileId.STEPPING_STONES ||
          tile === TileId.DIRT_PATH ||
          tile === TileId.STONE_STAIRS ||
          tile === TileId.WOOD_BRIDGE ||
          tile === TileId.COBBLESTONE ||
          tile === TileId.COURTYARD_PAVER ||
          tile === TileId.CRACKED_SLATE ||
          chunk.ramps[idx] > 0
        ) {
          continue;
        }

        const sub = subRegions[idx];
        const nearWater =
          (lx > 0 && isWater(chunk.tiles[ly * CHUNK_SIZE + lx - 1] as TileId)) ||
          (lx < CHUNK_SIZE - 1 && isWater(chunk.tiles[ly * CHUNK_SIZE + lx + 1] as TileId)) ||
          (ly > 0 && isWater(chunk.tiles[(ly - 1) * CHUNK_SIZE + lx] as TileId)) ||
          (ly < CHUNK_SIZE - 1 && isWater(chunk.tiles[(ly + 1) * CHUNK_SIZE + lx] as TileId));

        let densityThreshold = 0.30;
        if (sub === 'jungle') densityThreshold = 0.80;
        else if (sub === 'dense_forest') densityThreshold = 0.64;
        else if (sub === 'forest' || sub === 'taiga') densityThreshold = 0.38;
        else if (sub === 'swamp') densityThreshold = 0.44;
        else if (sub === 'savanna') densityThreshold = 0.25;
        else if (sub === 'desert') densityThreshold = 0.16;
        else if (sub === 'snow') densityThreshold = 0.27;
        else if (sub === 'clearing') densityThreshold = 0.18;

        const densityRoll = hashFloat(this.seed, tx, ty, 303);
        if (densityRoll > densityThreshold) continue;

        if (
          sub !== 'jungle' &&
          sub !== 'dense_forest' &&
          ((lx > 0 && chunk.nodes.has(`node_${tx - 1}_${ty}`)) ||
            (ly > 0 && chunk.nodes.has(`node_${tx}_${ty - 1}`)))
        ) {
          continue;
        }

        const kindRoll = hashFloat(this.seed, tx, ty, 304);
        const kind = this.pickNodeKind(biome, sub, heightTier, nearWater, kindRoll, tile);
        if (!kind) continue;

        const variant = Math.floor(hashFloat(this.seed, tx, ty, 309) * 3);
        const uid = `node_${tx}_${ty}`;
        chunk.nodes.set(uid, createResourceNode(uid, kind, tx + 0.5, ty + 0.5, variant));
      }
    }

    if (cx === 0 && cy === 0) {
      this.ensureStarterShowcase(chunk, extraStructures);
    }

    chunk.generated = true;
    chunk.dirtyRender = true;
    return { chunk, villageBundle, extraStructures };
  }

  generateChunk(cx: number, cy: number): ChunkData {
    return this.generateChunkWithExtras(cx, cy).chunk;
  }

  private decorateLandmarkCourtyard(
    chunk: ChunkData,
    centerLx: number,
    centerLy: number,
    extraStructures: WorldStructure[]
  ): void {
    const lm = chunk.landmark!;
    if (
      lm.kind !== 'ancient_ruins' &&
      lm.kind !== 'sakura_shrine' &&
      lm.kind !== 'mossy_fountain' &&
      lm.kind !== 'standing_stones'
    ) {
      return;
    }

    const baseWx = chunk.cx * CHUNK_SIZE;
    const baseWy = chunk.cy * CHUNK_SIZE;
    const baseH = Math.max(1, chunk.heights[centerLy * CHUNK_SIZE + centerLx]);

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const lx = centerLx + dx;
        const ly = centerLy + dy;
        if (lx < 1 || lx >= CHUNK_SIZE - 1 || ly < 1 || ly >= CHUNK_SIZE - 1) continue;
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist > 3) continue;
        const idx = ly * CHUNK_SIZE + lx;
        chunk.heights[idx] = baseH;
        chunk.ramps[idx] = 0;
        chunk.tiles[idx] =
          dx === 0 && dy === 2
            ? TileId.CRACKED_SLATE
            : (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? TileId.COURTYARD_PAVER : TileId.CRACKED_SLATE);
      }
    }

    const place = (suffix: string, kind: WorldStructure['kind'], dx: number, dy: number) => {
      const wx = baseWx + centerLx + dx + 0.5;
      const wy = baseWy + centerLy + dy + 0.5;
      const uid = `${lm.uid}_${suffix}`;
      const struct = createStructure(uid, kind, wx, wy, 0);
      extraStructures.push(struct);
      chunk.structureUids.add(uid);
    };

    if (lm.kind === 'ancient_ruins' || lm.kind === 'sakura_shrine') {
      place('statue', 'stone_statue', 0, -1);
      place('lantern_l', 'stone_lantern', -1, 0);
      place('lantern_r', 'stone_lantern', 1, 0);
      place('pillar_nw', 'ruined_pillar', -2, -1);
      place('pillar_ne', 'ruined_pillar', 2, -1);
      place('crate', 'wooden_crate', -1, 1);
      place('pot', 'clay_pot', 1, 1);
    } else if (lm.kind === 'mossy_fountain') {
      place('pond', 'koi_pond', 0, -1);
      place('lantern', 'stone_lantern', -1, 1);
      place('wall', 'stone_wall', 1, -1);
    } else if (lm.kind === 'standing_stones') {
      place('pillar_w', 'ruined_pillar', -1, 0);
      place('pillar_e', 'ruined_pillar', 1, 0);
      place('lantern', 'stone_lantern', 0, -1);
    }
  }

  private pickNodeKind(
    biome: BiomeId,
    sub: SubRegionKind,
    heightTier: number,
    nearWater: boolean,
    r: number,
    tile: TileId
  ): NodeKind | null {
    if (tile === TileId.BASALT_ASH) {
      if (r < 0.25) return 'gold_vein';
      if (r < 0.60) return 'iron_vein';
      return 'desert_rock';
    }

    if (nearWater && r < 0.24) {
      if (biome === 'JUNGLE' || biome === 'DESERT') return 'coconut_palm';
      if (biome === 'SWAMP') return 'willow_tree';
      if (biome === 'NORMAL' && r < 0.08) return 'flower_bush';
      return r < 0.14 ? 'clay_deposit' : 'reeds';
    }

    if (heightTier >= 3 && r < 0.24) {
      if (r < 0.06) return 'gold_vein';
      if (r < 0.15) return 'iron_vein';
      return 'copper_vein';
    }
    if (heightTier >= 2 && r < 0.14) {
      return r < 0.08 ? 'copper_vein' : 'iron_vein';
    }

    switch (biome) {
      case 'JUNGLE': {
        if (r < 0.28) return 'jungle_tree';
        if (r < 0.40) return 'mango_tree';
        if (r < 0.50) return 'banana_tree';
        if (r < 0.58) return 'gnarled_tree';
        if (r < 0.66) return 'coconut_palm';
        if (r < 0.78) return 'ferns';
        if (r < 0.85) return 'vine_cluster';
        if (r < 0.92) return 'wild_cotton';
        if (r < 0.96) return 'hollow_log';
        return 'agaric_mushroom';
      }
      case 'SWAMP': {
        if (r < 0.30) return 'willow_tree';
        if (r < 0.42) return 'gnarled_tree';
        if (r < 0.54) return 'hollow_log';
        if (r < 0.66) return 'bolete_mushroom';
        if (r < 0.76) return 'agaric_mushroom';
        if (r < 0.88) return 'ferns';
        return 'clay_deposit';
      }
      case 'SAVANNA': {
        if (r < 0.30) return 'baobab_tree';
        if (r < 0.44) return 'orange_tree';
        if (r < 0.54) return 'cypress_tree';
        if (r < 0.70) return 'tall_grass';
        if (r < 0.84) return 'copper_vein';
        return 'boulder';
      }
      case 'TAIGA': {
        if (r < 0.24) return 'spruce_tree';
        if (r < 0.42) return 'pine_tree';
        if (r < 0.54) return 'cypress_tree';
        if (r < 0.66) return 'autumn_maple';
        if (r < 0.76) return 'chanterelle_mushroom';
        if (r < 0.86) return 'bolete_mushroom';
        if (r < 0.93) return 'iron_vein';
        return 'boulder';
      }
      case 'DESERT': {
        if (nearWater && r < 0.5) return 'coconut_palm';
        if (r < 0.35) return 'cactus';
        if (r < 0.70) return 'desert_rock';
        if (r < 0.84) return 'desert_bloom';
        return 'copper_vein';
      }
      case 'SNOW': {
        if (r < 0.34) return 'snow_spruce';
        if (r < 0.48) return 'spruce_tree';
        if (r < 0.76) return 'frozen_boulder';
        if (r < 0.92) return 'ice_crystal';
        return 'iron_vein';
      }
      case 'NORMAL':
      default: {
        if (sub === 'clearing') {
          if (r < 0.14) return 'apple_tree';
          if (r < 0.22) return 'sakura_tree';
          if (r < 0.30) return 'spiral_tree';
          if (r < 0.42) return 'flower_bush';
          if (r < 0.52) return 'herb_patch';
          if (r < 0.64) return 'wild_cotton';
          if (r < 0.78) return 'berry_bush';
          if (r < 0.90) return 'tall_grass';
          return 'boulder';
        }
        if (sub === 'dense_forest') {
          if (r < 0.24) return 'oak_tree';
          if (r < 0.40) return 'birch_tree';
          if (r < 0.56) return 'pine_tree';
          if (r < 0.68) return 'gnarled_tree';
          if (r < 0.78) return 'autumn_maple';
          if (r < 0.86) return 'bolete_mushroom';
          if (r < 0.93) return 'chanterelle_mushroom';
          return 'agaric_mushroom';
        }
        if (r < 0.20) return 'oak_tree';
        if (r < 0.34) return 'birch_tree';
        if (r < 0.44) return 'apple_tree';
        if (r < 0.52) return 'sakura_tree';
        if (r < 0.60) return 'cypress_tree';
        if (r < 0.68) return 'flower_bush';
        if (r < 0.76) return 'herb_patch';
        if (r < 0.84) return 'boulder';
        if (r < 0.92) return 'berry_bush';
        return 'tall_grass';
      }
    }
  }

  private ensureStarterShowcase(chunk: ChunkData, extraStructures: WorldStructure[]): void {
    const guaranteed: { lx: number; ly: number; kind: NodeKind }[] = [
      { lx: 3, ly: 2, kind: 'oak_tree' },
      { lx: 2, ly: 5, kind: 'apple_tree' },
      { lx: 4, ly: 4, kind: 'boulder' },
      { lx: 1, ly: 4, kind: 'copper_vein' },
      { lx: 3, ly: 0, kind: 'berry_bush' },
      { lx: 2, ly: 2, kind: 'flower_bush' },
      { lx: 5, ly: 1, kind: 'birch_tree' },
      { lx: 1, ly: 5, kind: 'bolete_mushroom' },
    ];

    for (const item of guaranteed) {
      const idx = item.ly * CHUNK_SIZE + item.lx;
      const tile = chunk.tiles[idx] as TileId;
      if (
        isWater(tile) ||
        tile === TileId.DIRT_PATH ||
        tile === TileId.STONE_STAIRS ||
        tile === TileId.WOOD_BRIDGE ||
        tile === TileId.COBBLESTONE
      ) {
        chunk.tiles[idx] = TileId.GRASS;
      }
      chunk.heights[idx] = 1;
      chunk.ramps[idx] = 0;
      const uid = `node_${item.lx}_${item.ly}`;
      if (!chunk.nodes.has(uid)) {
        chunk.nodes.set(uid, createResourceNode(uid, item.kind, item.lx + 0.5, item.ly + 0.5, item.lx % 2));
      }
    }

    // Starter ancient lantern near the path at (2, 1) to welcome the player
    const lanternUid = 'starter_stone_lantern';
    extraStructures.push(createStructure(lanternUid, 'stone_lantern', 2.5, 1.5, 0));
    chunk.structureUids.add(lanternUid);
  }
}
