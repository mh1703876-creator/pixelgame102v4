import { BiomeId, ItemId, WildlifeEntity, WildlifeKind } from '../core/Types';

export interface WildlifeSpec {
  kind: WildlifeKind;
  name: string;
  biomes: BiomeId[];
  wanderSpeed: number;
  fleeSpeed: number;
  interactLabel?: string;
  requiresEmptyBottle?: boolean;
  harvestItem?: ItemId;
  bonusItem?: ItemId;
  harvestCooldownSeconds: number;
  soundKey: string;
}

export const WILDLIFE_SPECS: Record<WildlifeKind, WildlifeSpec> = {
  chicken: {
    kind: 'chicken',
    name: 'Frontier Chicken',
    biomes: ['NORMAL', 'JUNGLE', 'SAVANNA'],
    wanderSpeed: 0.85,
    fleeSpeed: 2.3,
    interactLabel: 'Collect Egg',
    harvestItem: 'egg',
    bonusItem: 'feather',
    harvestCooldownSeconds: 65,
    soundKey: 'animal_chicken',
  },
  duck: {
    kind: 'duck',
    name: 'Pond Duck',
    biomes: ['NORMAL', 'JUNGLE', 'SWAMP'],
    wanderSpeed: 0.9,
    fleeSpeed: 2.4,
    interactLabel: 'Collect Egg',
    harvestItem: 'egg',
    bonusItem: 'feather',
    harvestCooldownSeconds: 70,
    soundKey: 'animal_duck',
  },
  cow: {
    kind: 'cow',
    name: 'Pasture Cow',
    biomes: ['NORMAL', 'SAVANNA'],
    wanderSpeed: 0.65,
    fleeSpeed: 1.9,
    interactLabel: 'Milk Cow',
    requiresEmptyBottle: true,
    harvestItem: 'milk_bottle',
    harvestCooldownSeconds: 80,
    soundKey: 'animal_cow',
  },
  sheep: {
    kind: 'sheep',
    name: 'Woolly Sheep',
    biomes: ['NORMAL', 'SNOW', 'TAIGA'],
    wanderSpeed: 0.75,
    fleeSpeed: 2.1,
    interactLabel: 'Gather Wool',
    harvestItem: 'wool',
    harvestCooldownSeconds: 75,
    soundKey: 'animal_sheep',
  },
  pig: {
    kind: 'pig',
    name: 'Snuffling Pig',
    biomes: ['NORMAL', 'JUNGLE', 'SWAMP'],
    wanderSpeed: 0.8,
    fleeSpeed: 2.2,
    interactLabel: 'Forage Cuts',
    harvestItem: 'raw_meat',
    bonusItem: 'leather',
    harvestCooldownSeconds: 95,
    soundKey: 'animal_pig',
  },
  deer: {
    kind: 'deer',
    name: 'Meadow Deer',
    biomes: ['NORMAL', 'SNOW', 'TAIGA'],
    wanderSpeed: 1.15,
    fleeSpeed: 3.4,
    interactLabel: 'Harvest Cuts',
    harvestItem: 'raw_meat',
    bonusItem: 'leather',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_deer',
  },
  rabbit: {
    kind: 'rabbit',
    name: 'Wild Rabbit',
    biomes: ['NORMAL', 'DESERT', 'SNOW', 'SAVANNA', 'TAIGA'],
    wanderSpeed: 1.1,
    fleeSpeed: 3.1,
    interactLabel: 'Forage Cuts',
    harvestItem: 'raw_meat',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_rabbit',
  },
  fox: {
    kind: 'fox',
    name: 'Timber Fox',
    biomes: ['NORMAL', 'SNOW', 'JUNGLE', 'TAIGA'],
    wanderSpeed: 1.2,
    fleeSpeed: 3.2,
    interactLabel: 'Befriend',
    harvestItem: 'berry',
    harvestCooldownSeconds: 75,
    soundKey: 'animal_fox',
  },
  frog: {
    kind: 'frog',
    name: 'Mossy Frog',
    biomes: ['SWAMP', 'JUNGLE', 'NORMAL'],
    wanderSpeed: 0.75,
    fleeSpeed: 2.4,
    interactLabel: 'Inspect Frog',
    harvestItem: 'slime_gel',
    harvestCooldownSeconds: 85,
    soundKey: 'animal_frog',
  },
  butterfly: {
    kind: 'butterfly',
    name: 'Flutter Butterfly',
    biomes: ['NORMAL', 'JUNGLE', 'SAVANNA'],
    wanderSpeed: 1.25,
    fleeSpeed: 2.8,
    interactLabel: 'Catch Pollen',
    harvestItem: 'dye_gold',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_butterfly',
  },
  songbird: {
    kind: 'songbird',
    name: 'Frontier Songbird',
    biomes: ['NORMAL', 'JUNGLE', 'TAIGA', 'SAVANNA'],
    wanderSpeed: 1.2,
    fleeSpeed: 3.0,
    interactLabel: 'Gather Feather',
    harvestItem: 'feather',
    harvestCooldownSeconds: 70,
    soundKey: 'animal_songbird',
  },
  snail: {
    kind: 'snail',
    name: 'Marsh Snail',
    biomes: ['SWAMP', 'NORMAL'],
    wanderSpeed: 0.35,
    fleeSpeed: 0.55,
    interactLabel: 'Gather Shell Gel',
    harvestItem: 'slime_gel',
    harvestCooldownSeconds: 95,
    soundKey: 'animal_frog',
  },
  slime: {
    kind: 'slime',
    name: 'Dew Slime',
    biomes: ['SWAMP', 'JUNGLE'],
    wanderSpeed: 0.72,
    fleeSpeed: 1.7,
    interactLabel: 'Scoop Gel',
    harvestItem: 'slime_gel',
    harvestCooldownSeconds: 75,
    soundKey: 'animal_slime',
  },
  koi_fish: {
    kind: 'koi_fish',
    name: 'River Koi',
    biomes: ['NORMAL', 'JUNGLE', 'SWAMP'],
    wanderSpeed: 0.75,
    fleeSpeed: 1.9,
    interactLabel: 'Catch Koi',
    harvestItem: 'golden_koi',
    harvestCooldownSeconds: 120,
    soundKey: 'water',
  },
  stone_golem: {
    kind: 'stone_golem',
    name: 'Mossy Stone Golem',
    biomes: ['TAIGA', 'SNOW', 'NORMAL'],
    wanderSpeed: 0.45,
    fleeSpeed: 0.9,
    interactLabel: 'Accept Stone Gift',
    harvestItem: 'stone_brick',
    bonusItem: 'copper_ore',
    harvestCooldownSeconds: 110,
    soundKey: 'mine',
  },
  turtle: {
    kind: 'turtle',
    name: 'River Turtle',
    biomes: ['NORMAL', 'SWAMP', 'JUNGLE'],
    wanderSpeed: 0.4,
    fleeSpeed: 0.95,
    interactLabel: 'Gather Gel',
    harvestItem: 'slime_gel',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_frog',
  },
  crab: {
    kind: 'crab',
    name: 'Shoreline Crab',
    biomes: ['NORMAL', 'DESERT', 'JUNGLE', 'SAVANNA'],
    wanderSpeed: 0.82,
    fleeSpeed: 2.1,
    interactLabel: 'Gather Shell',
    harvestItem: 'clay',
    harvestCooldownSeconds: 85,
    soundKey: 'animal_frog',
  },
  owl: {
    kind: 'owl',
    name: 'Night Owl',
    biomes: ['NORMAL', 'TAIGA', 'SNOW'],
    wanderSpeed: 1.2,
    fleeSpeed: 3.1,
    interactLabel: 'Collect Plume',
    harvestItem: 'feather',
    harvestCooldownSeconds: 75,
    soundKey: 'animal_songbird',
  },
  firefly: {
    kind: 'firefly',
    name: 'Lantern Firefly',
    biomes: ['NORMAL', 'SWAMP', 'JUNGLE'],
    wanderSpeed: 0.95,
    fleeSpeed: 2.0,
    interactLabel: 'Admire Glow',
    harvestItem: 'dye_gold',
    harvestCooldownSeconds: 95,
    soundKey: 'animal_butterfly',
  },
  mountain_goat: {
    kind: 'mountain_goat',
    name: 'Alpine Goat',
    biomes: ['TAIGA', 'SNOW', 'NORMAL'],
    wanderSpeed: 0.95,
    fleeSpeed: 2.7,
    interactLabel: 'Milk Goat',
    requiresEmptyBottle: true,
    harvestItem: 'milk_bottle',
    bonusItem: 'wool',
    harvestCooldownSeconds: 85,
    soundKey: 'animal_sheep',
  },
  arctic_fox: {
    kind: 'arctic_fox',
    name: 'Arctic Fox',
    biomes: ['SNOW', 'TAIGA'],
    wanderSpeed: 1.25,
    fleeSpeed: 3.4,
    interactLabel: 'Befriend',
    harvestItem: 'ice_shard',
    harvestCooldownSeconds: 85,
    soundKey: 'animal_fox',
  },
  parrot: {
    kind: 'parrot',
    name: 'Scarlet Parrot',
    biomes: ['JUNGLE'],
    wanderSpeed: 1.35,
    fleeSpeed: 3.2,
    interactLabel: 'Gather Plume',
    harvestItem: 'feather',
    bonusItem: 'dye_red',
    harvestCooldownSeconds: 70,
    soundKey: 'animal_songbird',
  },
  monkey: {
    kind: 'monkey',
    name: 'Canopy Monkey',
    biomes: ['JUNGLE'],
    wanderSpeed: 1.3,
    fleeSpeed: 3.3,
    interactLabel: 'Trade Fruit',
    harvestItem: 'banana',
    harvestCooldownSeconds: 75,
    soundKey: 'animal_chicken',
  },
  camel: {
    kind: 'camel',
    name: 'Dune Camel',
    biomes: ['DESERT', 'SAVANNA'],
    wanderSpeed: 0.72,
    fleeSpeed: 2.0,
    interactLabel: 'Gather Wool',
    harvestItem: 'wool',
    bonusItem: 'leather',
    harvestCooldownSeconds: 95,
    soundKey: 'animal_cow',
  },
  sand_lizard: {
    kind: 'sand_lizard',
    name: 'Sun Gecko',
    biomes: ['DESERT', 'SAVANNA'],
    wanderSpeed: 1.2,
    fleeSpeed: 3.0,
    interactLabel: 'Inspect Lizard',
    harvestItem: 'dye_gold',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_frog',
  },
  wild_boar: {
    kind: 'wild_boar',
    name: 'Forest Boar',
    biomes: ['TAIGA', 'NORMAL', 'SWAMP'],
    wanderSpeed: 0.95,
    fleeSpeed: 2.6,
    interactLabel: 'Forage Truffles',
    harvestItem: 'mushroom_bolete',
    bonusItem: 'leather',
    harvestCooldownSeconds: 90,
    soundKey: 'animal_pig',
  },
  wolf: {
    kind: 'wolf',
    name: 'Timber Wolf',
    biomes: ['TAIGA', 'SNOW'],
    wanderSpeed: 1.25,
    fleeSpeed: 3.5,
    interactLabel: 'Befriend Wolf',
    harvestItem: 'leather',
    harvestCooldownSeconds: 95,
    soundKey: 'animal_fox',
  },
  honeybee: {
    kind: 'honeybee',
    name: 'Meadow Honeybee',
    biomes: ['NORMAL', 'SAVANNA', 'JUNGLE'],
    wanderSpeed: 1.15,
    fleeSpeed: 2.2,
    interactLabel: 'Gather Honey',
    harvestItem: 'honeycomb',
    harvestCooldownSeconds: 85,
    soundKey: 'animal_butterfly',
  },
};

export function createWildlife(
  uid: string,
  biome: BiomeId,
  wx: number,
  wy: number,
  roll: number,
  nearWater = false,
  isNight = false,
  elevation = 1
): WildlifeEntity {
  let kind: WildlifeKind = 'rabbit';

  if (isNight && roll < 0.24) {
    kind = biome === 'SWAMP' || biome === 'JUNGLE' || biome === 'NORMAL' ? 'firefly' : 'owl';
  } else if (nearWater && biome !== 'SNOW' && biome !== 'DESERT') {
    if (roll < 0.28) kind = 'duck';
    else if (roll < 0.54) kind = 'frog';
    else if (roll < 0.76) kind = 'turtle';
    else if (roll < 0.9) kind = 'crab';
    else kind = 'koi_fish';
  } else if (elevation >= 3) {
    if (roll < 0.48) kind = 'mountain_goat';
    else if (roll < 0.75) kind = 'stone_golem';
    else kind = biome === 'SNOW' ? 'arctic_fox' : 'owl';
  } else if (biome === 'DESERT') {
    if (roll < 0.35) kind = 'camel';
    else if (roll < 0.68) kind = 'sand_lizard';
    else if (roll < 0.88) kind = 'rabbit';
    else kind = 'crab';
  } else if (biome === 'SAVANNA') {
    if (roll < 0.26) kind = 'deer';
    else if (roll < 0.48) kind = 'chicken';
    else if (roll < 0.65) kind = 'camel';
    else if (roll < 0.82) kind = 'honeybee';
    else if (roll < 0.92) kind = 'sand_lizard';
    else kind = 'rabbit';
  } else if (biome === 'SWAMP') {
    if (roll < 0.26) kind = 'frog';
    else if (roll < 0.46) kind = 'snail';
    else if (roll < 0.64) kind = 'slime';
    else if (roll < 0.8) kind = 'turtle';
    else if (roll < 0.92) kind = 'wild_boar';
    else kind = 'duck';
  } else if (biome === 'SNOW') {
    if (roll < 0.26) kind = 'arctic_fox';
    else if (roll < 0.48) kind = 'sheep';
    else if (roll < 0.68) kind = 'mountain_goat';
    else if (roll < 0.84) kind = 'wolf';
    else kind = 'rabbit';
  } else if (biome === 'TAIGA') {
    if (roll < 0.2) kind = 'deer';
    else if (roll < 0.38) kind = 'wild_boar';
    else if (roll < 0.54) kind = 'wolf';
    else if (roll < 0.7) kind = 'sheep';
    else if (roll < 0.84) kind = 'mountain_goat';
    else if (roll < 0.93) kind = 'owl';
    else kind = 'stone_golem';
  } else if (biome === 'JUNGLE') {
    if (roll < 0.2) kind = 'parrot';
    else if (roll < 0.38) kind = 'monkey';
    else if (roll < 0.54) kind = 'butterfly';
    else if (roll < 0.7) kind = 'frog';
    else if (roll < 0.82) kind = 'turtle';
    else if (roll < 0.92) kind = 'slime';
    else kind = 'pig';
  } else {
    if (roll < 0.12) kind = 'chicken';
    else if (roll < 0.23) kind = 'cow';
    else if (roll < 0.34) kind = 'sheep';
    else if (roll < 0.44) kind = 'pig';
    else if (roll < 0.55) kind = 'deer';
    else if (roll < 0.66) kind = 'rabbit';
    else if (roll < 0.76) kind = 'honeybee';
    else if (roll < 0.84) kind = 'butterfly';
    else if (roll < 0.92) kind = 'songbird';
    else if (roll < 0.97) kind = 'fox';
    else kind = 'wild_boar';
  }

  return {
    uid,
    kind,
    wx,
    wy,
    vx: 0,
    vy: 0,
    facing: 'SE',
    state: 'idle',
    stateTimer: 1.2 + roll * 2.2,
    animTime: roll * 3,
    homeWx: wx,
    homeWy: wy,
    resourceCooldown: 0,
    hp: 3,
    tamed: false,
    isBaby: roll < 0.12,
    breedCooldown: 0,
    variant: Math.floor(roll * 4) % 3,
  };
}
