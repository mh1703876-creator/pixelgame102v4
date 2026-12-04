import { BiomeDefinition, BiomeId, TileId } from '../core/Types';

export const BIOME_DEFINITIONS: Record<BiomeId, BiomeDefinition> = {
  NORMAL: {
    id: 'NORMAL',
    name: 'Emerald Frontier',
    description: 'Sunlit meadowlands, oak & birch woods, flower glades, and peaceful river villages.',
    baseTile: TileId.GRASS,
    accentTile: TileId.DIRT_PATH,
    hungerDrainMult: 1.0,
    thirstDrainMult: 1.0,
    ambientTemp: 21,
    evaporationRate: 0.015,
    mapColor: '#69b842',
  },
  JUNGLE: {
    id: 'JUNGLE',
    name: 'Verdant Canopy',
    description: 'Dense towering tropical jungle teeming with ferns, mango & banana trees, clay banks, and waterfalls.',
    baseTile: TileId.JUNGLE_GRASS,
    accentTile: TileId.DIRT_PATH,
    hungerDrainMult: 1.15,
    thirstDrainMult: 1.18,
    ambientTemp: 29,
    evaporationRate: 0.008,
    mapColor: '#2d7a42',
  },
  DESERT: {
    id: 'DESERT',
    name: 'Sunscorch Dunes',
    description: 'Arid sandstone plateaus, palm oases, and sun-baked dunes where hydration drains quickly.',
    baseTile: TileId.DESERT_SAND,
    accentTile: TileId.SANDSTONE,
    hungerDrainMult: 1.28,
    thirstDrainMult: 1.72,
    ambientTemp: 36,
    evaporationRate: 0.045,
    mapColor: '#e6c87a',
  },
  SNOW: {
    id: 'SNOW',
    name: 'Frostpeak Tundra',
    description: 'Highland snowfields, blue-spruce ridges, frozen ponds, and glittering ice crystals.',
    baseTile: TileId.SNOW,
    accentTile: TileId.ICE,
    hungerDrainMult: 1.15,
    thirstDrainMult: 0.72,
    ambientTemp: -8,
    evaporationRate: 0.005,
    mapColor: '#d7e8ef',
  },
  SWAMP: {
    id: 'SWAMP',
    name: 'Misty Bayou',
    description: 'Weeping willows, muddy basins, frog lily ponds, reed thickets, and twilight fireflies.',
    baseTile: TileId.SWAMP_MUD,
    accentTile: TileId.SHALLOW_WATER,
    hungerDrainMult: 1.08,
    thirstDrainMult: 0.9,
    ambientTemp: 24,
    evaporationRate: 0.007,
    mapColor: '#486e4b',
  },
  SAVANNA: {
    id: 'SAVANNA',
    name: 'Amber Savanna',
    description: 'Golden flat-top baobab terraces, warm winds, copper outcrops, and sun-dappled plateaus.',
    baseTile: TileId.SAVANNA_GRASS,
    accentTile: TileId.DIRT_PATH,
    hungerDrainMult: 1.12,
    thirstDrainMult: 1.35,
    ambientTemp: 31,
    evaporationRate: 0.028,
    mapColor: '#b5a642',
  },
  TAIGA: {
    id: 'TAIGA',
    name: 'Autumn Highlands',
    description: 'Elevated spruce & scarlet maple ridges rich in iron ore veins, mushrooms, and brisk mountain air.',
    baseTile: TileId.FLOWER_MEADOW,
    accentTile: TileId.COBBLESTONE,
    hungerDrainMult: 1.08,
    thirstDrainMult: 0.95,
    ambientTemp: 11,
    evaporationRate: 0.012,
    mapColor: '#4f7a58',
  },
};

export function biomeIdToByte(id: BiomeId): number {
  switch (id) {
    case 'NORMAL':
      return 0;
    case 'DESERT':
      return 1;
    case 'SNOW':
      return 2;
    case 'JUNGLE':
      return 3;
    case 'SWAMP':
      return 4;
    case 'SAVANNA':
      return 5;
    case 'TAIGA':
      return 6;
  }
}

export function byteToBiomeId(byte: number): BiomeId {
  switch (byte) {
    case 1:
      return 'DESERT';
    case 2:
      return 'SNOW';
    case 3:
      return 'JUNGLE';
    case 4:
      return 'SWAMP';
    case 5:
      return 'SAVANNA';
    case 6:
      return 'TAIGA';
    default:
      return 'NORMAL';
  }
}
