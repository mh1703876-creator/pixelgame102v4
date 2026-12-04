import { CHUNK_SIZE } from '../config/constants';
import {
  BiomeId,
  ChunkData,
  TileId,
  VillageData,
  VillagerEntity,
  VillagerProfession,
  WorldStructure,
} from '../core/Types';
import { createStructure } from '../entities/Structure';
import { createVillager } from '../entities/Villager';
import { hashFloat } from '../utils/Hash';

const VILLAGE_NAMES: Record<BiomeId, string[]> = {
  NORMAL: ['Oakhearth Haven', 'Meadowbrook Crossing', 'Willowstead', 'Briarvale'],
  JUNGLE: ['Canopy Outpost', 'Mangrove Wharf', 'Verdant Hollow'],
  DESERT: ['Sunstone Oasis', 'Duneward Bazaar', 'Cinderwell'],
  SNOW: ['Frosthearth Hold', 'Sprucecrest Watch', 'Glacier Rest'],
  SWAMP: ['Reedwater Landing', 'Willowfen Hamlet', 'Boglantern'],
  SAVANNA: ['Baobab Rise', 'Ambersteppe Camp', 'Sunridge'],
  TAIGA: ['Maplewood Forge', 'Highland Hearth', 'Pinepeak Village'],
};

export interface GeneratedVillageBundle {
  village: VillageData;
  structures: WorldStructure[];
  villagers: VillagerEntity[];
}

export class VillageGenerator {
  constructor(private readonly seed: number) {}

  isVillageChunk(cx: number, cy: number): boolean {
    if (cx === 3 && cy === 2) return true;
    if (Math.abs(cx) <= 1 && Math.abs(cy) <= 1) return false;
    const gx = Math.floor(cx / 5);
    const gy = Math.floor(cy / 5);
    const pickLx = Math.floor(hashFloat(this.seed, gx, gy, 1101) * 5);
    const pickLy = Math.floor(hashFloat(this.seed, gx, gy, 1102) * 5);
    const localCx = ((cx % 5) + 5) % 5;
    const localCy = ((cy % 5) + 5) % 5;
    if (localCx !== pickLx || localCy !== pickLy) return false;
    if (gx === 0 && gy === 0) return false;
    return hashFloat(this.seed, cx, cy, 1103) < 0.74;
  }

  tryBuildVillageInChunk(chunk: ChunkData, dominantBiome: BiomeId): GeneratedVillageBundle | null {
    if (!this.isVillageChunk(chunk.cx, chunk.cy)) return null;

    const baseWx = chunk.cx * CHUNK_SIZE;
    const baseWy = chunk.cy * CHUNK_SIZE;
    const centerLx = 8;
    const centerLy = 8;
    const centerWx = baseWx + centerLx + 0.5;
    const centerWy = baseWy + centerLy + 0.5;
    const uid = `village_${chunk.cx}_${chunk.cy}`;
    const plazaHeight = Math.max(1, Math.min(2, chunk.heights[centerLy * CHUNK_SIZE + centerLx] || 1));

    // Sculpt an organic rounded multi-material courtyard plaza with natural grass outskirts
    for (let ly = 2; ly <= 14; ly++) {
      for (let lx = 2; lx <= 14; lx++) {
        const idx = ly * CHUNK_SIZE + lx;
        const dist = Math.hypot(lx - centerLx, ly - centerLy);
        const jitter = (hashFloat(this.seed, baseWx + lx, baseWy + ly, 1180) - 0.5) * 0.9;
        if (dist + jitter <= 6.4) {
          chunk.heights[idx] = plazaHeight;
          const isInnerCourtyard = dist <= 2.4;
          const isRoadSpoke =
            (Math.abs(lx - centerLx) <= 1 && Math.abs(ly - centerLy) <= 5) ||
            (Math.abs(ly - centerLy) <= 1 && Math.abs(lx - centerLx) <= 5);

          if (isInnerCourtyard) {
            chunk.tiles[idx] = dominantBiome === 'DESERT' ? TileId.SANDSTONE : TileId.COURTYARD_PAVER;
          } else if (isRoadSpoke) {
            chunk.tiles[idx] =
              dominantBiome === 'TAIGA' || dominantBiome === 'SWAMP'
                ? TileId.CRACKED_SLATE
                : TileId.COBBLESTONE;
          } else {
            chunk.tiles[idx] =
              dominantBiome === 'DESERT'
                ? TileId.SANDSTONE
                : dominantBiome === 'SNOW'
                  ? TileId.SNOW
                  : dominantBiome === 'JUNGLE'
                    ? TileId.JUNGLE_GRASS
                    : dominantBiome === 'SWAMP'
                      ? TileId.SWAMP_MUD
                      : dominantBiome === 'SAVANNA'
                        ? TileId.SAVANNA_GRASS
                        : TileId.GRASS;
          }
          chunk.wetness[idx] = 0;
        }
      }
    }

    const namePool = VILLAGE_NAMES[dominantBiome];
    const nameIdx = Math.floor(hashFloat(this.seed, chunk.cx, chunk.cy, 1104) * namePool.length);
    const village: VillageData = {
      uid,
      name: namePool[nameIdx],
      biome: dominantBiome,
      cx: chunk.cx,
      cy: chunk.cy,
      centerWx,
      centerWy,
      radius: 7,
      discovered: false,
    };

    const structures: WorldStructure[] = [];
    const villagers: VillagerEntity[] = [];

    // Scenic centerpiece: Octagonal Koi Pond in lush villages, Stone Well or Statue elsewhere
    const centerRoll = hashFloat(this.seed, chunk.cx, chunk.cy, 1120);
    if ((dominantBiome === 'NORMAL' || dominantBiome === 'TAIGA' || dominantBiome === 'JUNGLE') && centerRoll < 0.55) {
      structures.push(
        createStructure(`${uid}_koi`, 'koi_pond', baseWx + 8 + 0.5, baseWy + 8 + 0.5, 0, uid)
      );
    } else if (centerRoll > 0.82) {
      structures.push(
        createStructure(`${uid}_statue`, 'stone_statue', baseWx + 8 + 0.5, baseWy + 8 + 0.5, 0, uid)
      );
    } else {
      structures.push(
        createStructure(`${uid}_well`, 'village_well', baseWx + 8 + 0.5, baseWy + 8 + 0.5, 0, uid)
      );
    }

    // Warm stone lanterns & lamps framing the plaza
    const useStoneLantern = dominantBiome === 'NORMAL' || dominantBiome === 'TAIGA' || dominantBiome === 'SWAMP';
    structures.push(
      createStructure(`${uid}_lamp_n`, useStoneLantern ? 'stone_lantern' : 'village_lamp', baseWx + 6 + 0.5, baseWy + 6 + 0.5, 0, uid)
    );
    structures.push(
      createStructure(`${uid}_lamp_s`, useStoneLantern ? 'stone_lantern' : 'village_lamp', baseWx + 10 + 0.5, baseWy + 10 + 0.5, 0, uid)
    );

    const profs: VillagerProfession[] = [
      'general_trader',
      'farmer',
      'wood_trader',
      'food_trader',
      'tailor',
      'blacksmith',
    ];
    // Asymmetric organic town layout instead of a fixed identical grid
    const variantLayout = Math.floor(hashFloat(this.seed, chunk.cx, chunk.cy, 1125) * 2);
    const houseSpots: [number, number][] =
      variantLayout === 0
        ? [
            [4, 4],
            [12, 5],
            [5, 12],
          ]
        : [
            [4, 5],
            [11, 4],
            [12, 12],
          ];
    const stallSpots: [number, number][] =
      variantLayout === 0
        ? [
            [10, 6],
            [6, 10],
            [11, 11],
          ]
        : [
            [6, 6],
            [10, 9],
            [5, 10],
          ];

    for (let i = 0; i < houseSpots.length; i++) {
      const [hx, hy] = houseSpots[i];
      structures.push(createStructure(`${uid}_house_${i}`, 'village_house', baseWx + hx + 0.5, baseWy + hy + 0.5, i % 2, uid));
    }

    // Rustic village life props: wooden crate, clay pot, stone parapet segments, and coop/beehive
    structures.push(createStructure(`${uid}_crate_0`, 'wooden_crate', baseWx + 5 + 0.5, baseWy + 4 + 0.5, 0, uid));
    structures.push(createStructure(`${uid}_pot_0`, 'clay_pot', baseWx + 11 + 0.5, baseWy + 6 + 0.5, 0, uid));
    if (dominantBiome !== 'SNOW' && dominantBiome !== 'DESERT') {
      structures.push(
        createStructure(
          `${uid}_farm_prop`,
          centerRoll < 0.5 ? 'chicken_coop' : 'beehive',
          baseWx + 3 + 0.5,
          baseWy + 10 + 0.5,
          0,
          uid
        )
      );
    }

    for (let i = 0; i < stallSpots.length; i++) {
      const [sx, sy] = stallSpots[i];
      structures.push(createStructure(`${uid}_stall_${i}`, 'village_stall', baseWx + sx + 0.5, baseWy + sy + 0.5, 0, uid));

      const [hx, hy] = houseSpots[i % houseSpots.length];
      const profRoll = Math.floor(hashFloat(this.seed, chunk.cx, chunk.cy, 1110 + i) * profs.length);
      const prof = i === 0 ? 'general_trader' : profs[(profRoll + i) % profs.length];
      const workWx = baseWx + sx + 0.5;
      const workWy = baseWy + sy + 1.1;
      const homeWx = baseWx + hx + 0.5;
      const homeWy = baseWy + hy + 1.1;

      villagers.push(
        createVillager(
          `${uid}_npc_${i}`,
          uid,
          dominantBiome,
          prof,
          homeWx,
          homeWy,
          workWx,
          workWy,
          Math.abs(chunk.cx * 7 + chunk.cy * 13 + i)
        )
      );
    }

    chunk.villageId = uid;
    chunk.dirtyRender = true;
    return { village, structures, villagers };
  }
}
