import { BiomeId, TileId, WorldGenPreset } from '../core/Types';
import { clamp, lerp } from '../utils/MathUtils';
import { SimplexNoise2D } from './Noise';

export type SubRegionKind =
  | 'clearing'
  | 'forest'
  | 'dense_forest'
  | 'jungle'
  | 'desert'
  | 'snow'
  | 'swamp'
  | 'savanna'
  | 'taiga';

export interface TerrainSample {
  elevation: number;
  heightTier: number;
  temperature: number;
  moisture: number;
  biome: BiomeId;
  subRegion: SubRegionKind;
  tile: TileId;
  isPath: boolean;
}

export class BiomeGenerator {
  private readonly elevNoise: SimplexNoise2D;
  private readonly warpXNoise: SimplexNoise2D;
  private readonly warpYNoise: SimplexNoise2D;
  private readonly tempNoise: SimplexNoise2D;
  private readonly moistNoise: SimplexNoise2D;
  private readonly ridgeNoise: SimplexNoise2D;
  private readonly canopyNoise: SimplexNoise2D;

  constructor(seed: number, private readonly preset: WorldGenPreset = 'classic') {
    this.elevNoise = new SimplexNoise2D(seed ^ 0x1a2b3c4d);
    this.warpXNoise = new SimplexNoise2D(seed ^ 0x2f4e6d8c);
    this.warpYNoise = new SimplexNoise2D(seed ^ 0x8a7b6c5d);
    this.tempNoise = new SimplexNoise2D(seed ^ 0x5e6f7a8b);
    this.moistNoise = new SimplexNoise2D(seed ^ 0x9c0d1e2f);
    this.ridgeNoise = new SimplexNoise2D(seed ^ 0x3b4c5d6e);
    this.canopyNoise = new SimplexNoise2D(seed ^ 0x7d8e9fa1);
  }

  sample(tx: number, ty: number): TerrainSample {
    const d = Math.sqrt(tx * tx + ty * ty);
    const s = clamp(d / 34, 0, 1);

    // Domain-warped coordinates produce sweeping ridges, curved coves, terraced hills & natural valleys
    const warpX = this.warpXNoise.noise2D(tx * 0.016, ty * 0.016) * 7.2;
    const warpY = this.warpYNoise.noise2D(tx * 0.016 + 120, ty * 0.016 - 120) * 7.2;
    const wx = tx + warpX;
    const wy = ty + warpY;

    const n1 = this.elevNoise.normalized(wx * 0.011, wy * 0.011);
    const n2 = this.elevNoise.normalized(wx * 0.032, wy * 0.032);
    const n3 = this.elevNoise.normalized(wx * 0.09, wy * 0.09);
    let elevation = 0.65 * n1 + 0.24 * n2 + 0.11 * n3;

    // World Generation Preset Modifiers
    if (this.preset === 'archipelago') {
      elevation = elevation * 0.94 - 0.085;
    } else if (this.preset === 'highlands') {
      elevation = elevation * 1.08 + 0.075;
    }

    // Continuous winding river channels with wider organic bends
    const riverNoise = 1 - Math.abs(this.ridgeNoise.noise2D(wx * 0.012 - 300, wy * 0.012 + 700));
    if (d > 14 && riverNoise > 0.935 && elevation < 0.74) {
      elevation = Math.min(elevation, riverNoise > 0.968 ? 0.23 : 0.34);
    }

    // Organic Starter Frontier Showcase Zone:
    // 1) Sunlit grassy hub at (0, 0) on tier 1
    // 2) Domain-warped organic starter lake around (8, 0) with rocky/grassy islet at (9.5, 1)
    // 3) Curved multi-tier hillside terrace around (-7, -7) stepping up 1 -> 2 -> 3
    const pondWarp = this.warpXNoise.noise2D(tx * 0.36 + 11, ty * 0.36 - 7) * 1.15;
    const pondDist = Math.hypot((tx - 8.2) * 0.86, (ty - 0.4) * 1.1) + pondWarp;
    const isletDist = Math.hypot(tx - 9.4, ty - 1.2);

    const hillWarp = this.warpYNoise.noise2D(tx * 0.30 - 17, ty * 0.30 + 23) * 1.1;
    const hillDist = Math.hypot((tx + 6.8) * 0.92, (ty + 6.8) * 0.95) + hillWarp;

    if (d <= 4.8) {
      elevation = clamp(elevation, 0.50, 0.56);
    } else if (isletDist <= 1.05) {
      elevation = 0.51;
    } else if (pondDist <= 3.35 && d > 5.0) {
      elevation = pondDist <= 1.7 ? 0.24 : 0.335;
    } else if (hillDist <= 1.9 && d > 6.5) {
      elevation = 0.78;
    } else if (hillDist <= 4.1 && d > 5.2) {
      elevation = 0.66;
    } else if (d <= 14) {
      elevation = clamp(elevation, 0.45, 0.57);
    }

    // Discrete multi-tier height mapping (0..4)
    let heightTier = 1;
    if (elevation < 0.24) {
      heightTier = 0;
    } else if (elevation < 0.58) {
      heightTier = 1;
    } else if (elevation < 0.73) {
      heightTier = 2;
    } else if (elevation < 0.85) {
      heightTier = 3;
    } else {
      heightTier = 4;
    }

    let temperature = lerp(0.54, this.tempNoise.normalized(tx * 0.0042 + 1000, ty * 0.0042 + 1000), s);
    let moisture = lerp(0.56, this.moistNoise.normalized(tx * 0.0052 - 2000, ty * 0.0052 - 2000), s);
    const canopy = this.canopyNoise.normalized(tx * 0.022 + 400, ty * 0.022 - 400);
    const microPool = this.canopyNoise.normalized(tx * 0.14 - 80, ty * 0.14 + 80);

    if (this.preset === 'jungle') {
      temperature = lerp(temperature, 0.72, 0.48);
      moisture = lerp(moisture, 0.76, 0.52);
    }

    let biome: BiomeId = 'NORMAL';
    let subRegion: SubRegionKind = canopy > 0.56 ? 'dense_forest' : canopy > 0.34 ? 'forest' : 'clearing';

    if (d > 20) {
      if (temperature < 0.29) {
        biome = 'SNOW';
        subRegion = 'snow';
      } else if (temperature < 0.43 && heightTier >= 2) {
        biome = 'TAIGA';
        subRegion = 'taiga';
      } else if (temperature > 0.65 && moisture < 0.40) {
        biome = 'DESERT';
        subRegion = 'desert';
      } else if (temperature > 0.56 && moisture < 0.54 && moisture >= 0.40) {
        biome = 'SAVANNA';
        subRegion = 'savanna';
      } else if (moisture > 0.66 && heightTier <= 1 && temperature >= 0.43 && temperature <= 0.62) {
        biome = 'SWAMP';
        subRegion = 'swamp';
      } else if (temperature > 0.51 && moisture > 0.57) {
        biome = 'JUNGLE';
        subRegion = 'jungle';
      }
    }

    const ridge = 1 - Math.abs(this.ridgeNoise.noise2D(wx * 0.018 + 500, wy * 0.018 + 500));
    const curveTrailToHill = tx <= 0 && tx >= -5 && ty === Math.round(tx * 0.8);
    const curveTrailToPond = ty === 0 && tx >= 2 && tx <= 5;
    const isStarterTrail = curveTrailToHill || curveTrailToPond;
    const isPath = isStarterTrail || (elevation >= 0.30 && elevation <= 0.83 && ridge > 0.942);

    let tile: TileId;
    if (elevation < 0.265) {
      tile = TileId.DEEP_WATER;
    } else if (elevation < 0.368) {
      // Stepping stones where trails ford shallow creeks & stream crossings!
      tile = isPath && !isStarterTrail && biome !== 'SNOW' ? TileId.STEPPING_STONES : TileId.SHALLOW_WATER;
    } else if (elevation < 0.415) {
      tile = biome === 'SNOW' ? TileId.SNOW : biome === 'SWAMP' ? TileId.SWAMP_MUD : TileId.SAND_SHORE;
    } else if (heightTier >= 4 && temperature > 0.46 && d > 28) {
      // Dramatic volcanic caldera ridges & lava crust pools on high hot peaks
      tile = n3 > 0.74 ? TileId.LAVA_CRUST : TileId.BASALT_ASH;
    } else if (isPath && biome !== 'SNOW') {
      tile = biome === 'DESERT' ? TileId.SANDSTONE : elevation > 0.74 ? TileId.CRACKED_SLATE : TileId.DIRT_PATH;
    } else {
      switch (biome) {
        case 'DESERT':
          tile = heightTier >= 2 ? TileId.SANDSTONE : TileId.DESERT_SAND;
          break;
        case 'SNOW':
          tile = elevation > 0.78 ? TileId.ICE : TileId.SNOW;
          break;
        case 'JUNGLE':
          if (moisture > 0.64 && microPool > 0.81 && heightTier <= 2 && d > 6) {
            tile = TileId.MINI_POND_GRASS;
          } else {
            tile = canopy > 0.68 ? TileId.OVERGROWN_TURF : TileId.JUNGLE_GRASS;
          }
          break;
        case 'SWAMP':
          tile = microPool > 0.78 && d > 6 ? TileId.MINI_POND_GRASS : TileId.SWAMP_MUD;
          break;
        case 'SAVANNA':
          tile = TileId.SAVANNA_GRASS;
          break;
        case 'TAIGA':
          tile = canopy > 0.56 ? TileId.OVERGROWN_TURF : canopy > 0.36 ? TileId.GRASS : TileId.FLOWER_MEADOW;
          break;
        case 'NORMAL':
        default:
          if (d > 7 && moisture > 0.54 && microPool > 0.84 && heightTier <= 2) {
            tile = TileId.MINI_POND_GRASS;
          } else if (canopy > 0.72) {
            tile = TileId.OVERGROWN_TURF;
          } else {
            tile = canopy < 0.32 ? TileId.FLOWER_MEADOW : TileId.GRASS;
          }
          break;
      }
    }

    return {
      elevation,
      heightTier,
      temperature,
      moisture,
      biome,
      subRegion,
      tile,
      isPath,
    };
  }
}
