export type BiomeId = 'NORMAL' | 'JUNGLE' | 'DESERT' | 'SNOW' | 'SWAMP' | 'SAVANNA' | 'TAIGA';

export type SeasonKind = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
export type PixelDensityMode = 'ultra' | 'classic';
export type WorldGenPreset = 'classic' | 'archipelago' | 'highlands' | 'jungle';

export const enum TileId {
  DEEP_WATER = 0,
  SHALLOW_WATER = 1,
  SAND_SHORE = 2,
  GRASS = 3,
  DIRT_PATH = 4,
  DESERT_SAND = 5,
  SANDSTONE = 6,
  SNOW = 7,
  ICE = 8,
  WOOD_BRIDGE = 9,
  JUNGLE_GRASS = 10,
  COBBLESTONE = 11,
  WOOD_FLOOR_INTERIOR = 12,
  STONE_STAIRS = 13,
  DOCK_PLANK = 14,
  SWAMP_MUD = 15,
  SAVANNA_GRASS = 16,
  FARMLAND = 17,
  FLOWER_MEADOW = 18,
  COURTYARD_PAVER = 19,
  CRACKED_SLATE = 20,
  BASALT_ASH = 21,
  LAVA_CRUST = 22,
  MINI_POND_GRASS = 23,
  OVERGROWN_TURF = 24,
  STEPPING_STONES = 25,
}

export type WeatherState =
  | 'CLEAR'
  | 'CLOUDY'
  | 'LIGHT_RAIN'
  | 'HEAVY_RAIN'
  | 'STORM'
  | 'SNOWFALL'
  | 'SNOWSTORM'
  | 'FOG';

export type PrecipitationType = 'NONE' | 'RAIN' | 'SNOW';
export type TimePhase = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT' | 'MIDNIGHT';
export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'DEAD';

export type ItemId =
  // Basic & Biome Resources
  | 'wood_log'
  | 'stick'
  | 'stone'
  | 'stone_brick'
  | 'fiber'
  | 'coal'
  | 'copper_ore'
  | 'iron_ore'
  | 'gold_ore'
  | 'copper_ingot'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'clay'
  | 'brick'
  | 'rope'
  | 'cloth'
  | 'slime_gel'
  | 'feather'
  | 'ice_shard'
  | 'wool'
  | 'leather'
  // Dyes
  | 'dye_red'
  | 'dye_blue'
  | 'dye_gold'
  | 'dye_emerald'
  | 'dye_violet'
  | 'dye_rose'
  // Foraged & Farmed Food + Fish + Mushrooms + Honey
  | 'berry'
  | 'apple'
  | 'mango'
  | 'orange'
  | 'coconut'
  | 'banana'
  | 'cactus_fruit'
  | 'cooked_berry'
  | 'baked_apple'
  | 'raw_meat'
  | 'cooked_meat'
  | 'egg'
  | 'cooked_egg'
  | 'milk_bottle'
  | 'honeycomb'
  | 'herb_mint'
  | 'mushroom_bolete'
  | 'mushroom_agaric'
  | 'mushroom_chanterelle'
  | 'raw_trout'
  | 'raw_piranha'
  | 'raw_perch'
  | 'golden_koi'
  | 'cooked_fish'
  | 'wheat'
  | 'carrot'
  | 'pumpkin'
  | 'cotton'
  | 'flour'
  | 'bread'
  | 'fruit_salad'
  | 'hearty_stew'
  | 'carrot_soup'
  | 'pumpkin_pie'
  | 'berry_jam'
  | 'herb_tea'
  // Seeds
  | 'berry_seed'
  | 'wheat_seed'
  | 'carrot_seed'
  | 'pumpkin_seed'
  | 'cotton_seed'
  // Tools & Gear
  | 'stone_axe'
  | 'stone_pickaxe'
  | 'copper_axe'
  | 'copper_pickaxe'
  | 'iron_axe'
  | 'iron_pickaxe'
  | 'fishing_rod'
  | 'hoe'
  | 'watering_can'
  | 'shears'
  | 'torch'
  | 'explorer_lantern'
  | 'wooden_raft'
  // Wearable Clothing & Backpacks
  | 'straw_hat'
  | 'explorer_cap'
  | 'wool_beanie'
  | 'flower_crown'
  | 'miner_helmet'
  | 'jungle_bandana'
  | 'traveler_tunic'
  | 'summer_dress'
  | 'wool_parka'
  | 'rain_slicker'
  | 'jungle_vest'
  | 'desert_robe'
  | 'forest_overalls'
  | 'royal_cloak'
  | 'leather_boots'
  | 'snowshoes'
  | 'swim_flippers'
  | 'cargo_pants'
  | 'pleated_skirt'
  | 'small_satchel'
  | 'ranger_pack'
  | 'expedition_pack'
  | 'crystal_pack'
  | 'warm_scarf'
  | 'lucky_charm'
  // Placeable Structures & Utilities
  | 'campfire_kit'
  | 'bridge_kit'
  | 'stone_bridge_kit'
  | 'dock_kit'
  | 'beacon_kit'
  | 'shelter_kit'
  | 'tent_kit'
  | 'cottage_kit'
  | 'wooden_chest'
  | 'wooden_wall'
  | 'stone_wall_kit'
  | 'wooden_floor'
  | 'fence_kit'
  | 'signpost_kit'
  | 'workbench'
  | 'furnace_kit'
  | 'anvil_kit'
  | 'loom_kit'
  | 'carpenter_kit'
  | 'windmill_kit'
  | 'rain_barrel_kit'
  | 'composter_kit'
  | 'waystone_kit'
  | 'wardrobe_kit'
  | 'koi_pond_kit'
  | 'stone_statue_kit'
  | 'stone_lantern_kit'
  | 'ruined_pillar_kit'
  | 'crate_kit'
  | 'clay_pot_kit'
  | 'chicken_coop_kit'
  | 'livestock_barn_kit'
  | 'beehive_kit'
  | 'birdhouse_kit'
  | 'scarecrow_kit'
  | 'gazebo_kit'
  | 'empty_bottle'
  | 'water_bottle'
  | 'water_container'
  | 'lantern_kit';

export type ItemCategory = 'resource' | 'food' | 'tool' | 'structure' | 'utility' | 'clothing' | 'material';

export type ToolKind = 'none' | 'axe' | 'pickaxe' | 'torch' | 'shears' | 'rod' | 'hoe' | 'watering_can';

export type EquipSlotKind = 'head' | 'torso' | 'legs' | 'back' | 'accessory';

export type ClothingStyleId =
  | 'straw_hat'
  | 'explorer_cap'
  | 'wool_beanie'
  | 'flower_crown'
  | 'miner_helmet'
  | 'jungle_bandana'
  | 'traveler_tunic'
  | 'summer_dress'
  | 'wool_parka'
  | 'rain_slicker'
  | 'jungle_vest'
  | 'desert_robe'
  | 'forest_overalls'
  | 'royal_cloak'
  | 'leather_boots'
  | 'snowshoes'
  | 'swim_flippers'
  | 'cargo_pants'
  | 'pleated_skirt'
  | 'small_satchel'
  | 'ranger_pack'
  | 'expedition_pack'
  | 'crystal_pack'
  | 'warm_scarf'
  | 'lucky_charm';

export type NodeKind =
  | 'oak_tree'
  | 'birch_tree'
  | 'pine_tree'
  | 'spruce_tree'
  | 'willow_tree'
  | 'sakura_tree'
  | 'autumn_maple'
  | 'jungle_tree'
  | 'coconut_palm'
  | 'banana_tree'
  | 'baobab_tree'
  | 'apple_tree'
  | 'mango_tree'
  | 'orange_tree'
  | 'berry_tree'
  | 'gnarled_tree'
  | 'spiral_tree'
  | 'cypress_tree'
  | 'berry_bush'
  | 'flower_bush'
  | 'boulder'
  | 'submerged_boulder'
  | 'copper_vein'
  | 'iron_vein'
  | 'gold_vein'
  | 'clay_deposit'
  | 'tall_grass'
  | 'ferns'
  | 'wild_cotton'
  | 'mushroom_patch'
  | 'bolete_mushroom'
  | 'agaric_mushroom'
  | 'chanterelle_mushroom'
  | 'herb_patch'
  | 'hollow_log'
  | 'lily_pad'
  | 'lotus_cluster'
  | 'reeds'
  | 'vine_cluster'
  | 'cactus'
  | 'desert_rock'
  | 'desert_bloom'
  | 'snow_spruce'
  | 'frozen_boulder'
  | 'ice_crystal';

export type CropKind = 'berry' | 'wheat' | 'carrot' | 'pumpkin' | 'cotton';

export type StructureKind =
  | 'campfire'
  | 'beacon'
  | 'shelter'
  | 'tent'
  | 'cottage'
  | 'chest'
  | 'workbench'
  | 'furnace'
  | 'anvil'
  | 'loom'
  | 'carpenter'
  | 'windmill'
  | 'rain_barrel'
  | 'composter'
  | 'waystone'
  | 'wardrobe'
  | 'signpost'
  | 'fence'
  | 'wall'
  | 'stone_wall'
  | 'floor'
  | 'dock'
  | 'stone_bridge'
  | 'farm'
  | 'lantern'
  | 'koi_pond'
  | 'stone_statue'
  | 'stone_lantern'
  | 'ruined_pillar'
  | 'wooden_crate'
  | 'clay_pot'
  | 'chicken_coop'
  | 'livestock_barn'
  | 'beehive'
  | 'birdhouse'
  | 'scarecrow'
  | 'gazebo'
  | 'village_house'
  | 'village_stall'
  | 'village_lamp'
  | 'village_well';

export type LandmarkKind =
  | 'abandoned_camp'
  | 'ancient_ruins'
  | 'treasure_cache'
  | 'crystal_formation'
  | 'standing_stones'
  | 'sakura_shrine'
  | 'mossy_fountain';

export type FacingDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'jump'
  | 'swim'
  | 'fish'
  | 'gather'
  | 'chop'
  | 'mine'
  | 'eat'
  | 'hurt'
  | 'death'
  | 'respawn'
  | 'sleep';

export type SleepDeprivationStage = 0 | 1 | 2 | 3;

export interface CharacterAppearance {
  skinTone: string;
  eyeColor: string;
  eyeStyle: 'round' | 'bright' | 'calm';
  hairStyle: number; // 0..11
  hairColor: string;
  facialStyle: 'none' | 'blush' | 'freckles' | 'beard' | 'glasses';
  outfitColor: string;
  accentColor: string;
  presetName?: string;
}

export interface EquipmentState {
  head: InventorySlot | null;
  torso: InventorySlot | null;
  legs: InventorySlot | null;
  back: InventorySlot | null;
  accessory: InventorySlot | null;
}

export type SkillId =
  | 'woodcutting'
  | 'mining'
  | 'foraging'
  | 'farming'
  | 'tailoring'
  | 'cooking'
  | 'swimming'
  | 'exploration';

export interface SkillProgress {
  level: number;
  xp: number;
}

export type SkillMap = Record<SkillId, SkillProgress>;

export interface FoodBuff {
  id: string;
  label: string;
  kind: 'speed' | 'warmth' | 'stamina' | 'gather' | 'luck';
  multiplier: number;
  remainingSeconds: number;
}

export interface PlayerStats {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  maxHunger: number;
  thirst: number;
  maxThirst: number;
  warmth: number;
  maxWarmth: number;
  sleep: number;
  maxSleep: number;
}

export interface InventorySlot {
  itemId: ItemId | null;
  count: number;
  durability?: number;
  maxDurability?: number;
  charges?: number;
  tintHex?: string;
  locked?: boolean;
}

export interface Inventory {
  slots: InventorySlot[];
  hotbarSize: number;
  capacity: number;
  selectedHotbarIndex: number;
}

export interface ItemDefinition {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  maxStack: number;
  toolKind?: ToolKind;
  toolTier?: number; // 1 stone, 2 copper, 3 iron
  maxDurability?: number;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  warmthRestore?: number;
  sleepRestore?: number;
  staminaRestore?: number;
  buff?: { kind: FoodBuff['kind']; label: string; multiplier: number; durationSeconds: number };
  placesStructure?: StructureKind;
  placesBridge?: boolean;
  placesDock?: boolean;
  plantsCrop?: CropKind;
  isRawMaterial?: boolean;
  cookOutputItem?: ItemId;
  cookDurationSeconds?: number;
  smeltOutputItem?: ItemId;
  smeltDurationSeconds?: number;
  equipSlot?: EquipSlotKind;
  clothingStyle?: ClothingStyleId;
  warmthBonus?: number;
  heatResistBonus?: number;
  rainProtectBonus?: number;
  speedBonus?: number;
  swimBonus?: number;
  backpackBonusSlots?: number;
  lightAuraBonus?: number;
  dyeColorHex?: string;
  buyPrice?: number;
  sellPrice?: number;
  iconKey: string;
}

export interface RecipeIngredient {
  itemId: ItemId;
  count: number;
}

export type CraftingStationKind = 'campfire' | 'workbench' | 'furnace' | 'anvil' | 'loom' | 'carpenter' | 'windmill';

export interface RecipeDefinition {
  id: string;
  outputItem: ItemId;
  outputCount: number;
  ingredients: RecipeIngredient[];
  requiresCampfire?: boolean;
  requiresWorkbench?: boolean;
  station?: CraftingStationKind;
  category: 'tools' | 'survival' | 'structures' | 'materials' | 'clothing' | 'farming';
  description: string;
}

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  description: string;
  baseTile: TileId;
  accentTile: TileId;
  hungerDrainMult: number;
  thirstDrainMult: number;
  ambientTemp: number;
  evaporationRate: number;
  mapColor: string;
}

export interface StructureDefinition {
  kind: StructureKind;
  name: string;
  description: string;
  blocksMovement: boolean;
  lightRadius: number;
  maxFuel: number;
  fuelBurnPerSec: number;
  warmthRadius: number;
  warmthRate: number;
  shelterRadius: number;
  placeOnWater?: boolean;
  isFloor?: boolean;
  rotatable?: boolean;
  footprintW?: number;
  footprintH?: number;
  interactLabel: string;
}

export interface ResourceNode {
  uid: string;
  kind: NodeKind;
  wx: number;
  wy: number;
  hp: number;
  maxHp: number;
  requiredTool: 'none' | 'axe' | 'pickaxe';
  minToolTier?: number;
  shakeTimer: number;
  flashTimer: number;
  harvestable: boolean;
  regrowTimer: number;
  fruitReady?: boolean;
  fruitRegrowTimer?: number;
  fallTimer?: number;
  variant?: number;
}

export interface CampfireCookingSlot {
  inputItem: ItemId | null;
  outputItem: ItemId | null;
  outputCount: number;
  progress: number;
  duration: number;
}

export interface TentInteriorData {
  lanternOn: boolean;
  storage: InventorySlot[];
}

export interface WorldStructure {
  uid: string;
  kind: StructureKind;
  wx: number;
  wy: number;
  fuel: number;
  maxFuel: number;
  rotation: number;
  health: number;
  isActive: boolean;
  storage?: InventorySlot[];
  growthTimer?: number;
  cropKind?: CropKind;
  watered?: boolean;
  waterLevel?: number;
  signText?: string;
  cookingSlots?: CampfireCookingSlot[];
  tentInterior?: TentInteriorData;
  villageId?: string;
  passiveTimer?: number;
}

export interface DroppedItem {
  active: boolean;
  uid: string;
  itemId: ItemId;
  count: number;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  magnetized: boolean;
  blockedPickupTimer: number;
  durability?: number;
  charges?: number;
  tintHex?: string;
}

export type ParticleKind = 'chip' | 'spark' | 'smoke' | 'rain' | 'snow' | 'leaf' | 'water' | 'levelup' | 'heal' | 'petal' | 'bubble';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
}

export type FootprintSurface = 'snow' | 'sand' | 'mud' | 'grass';

export interface Footprint {
  active: boolean;
  wx: number;
  wy: number;
  angle: number;
  isLeft: boolean;
  surface: FootprintSurface;
  life: number;
  maxLife: number;
  alpha: number;
}

export type WildlifeKind =
  | 'chicken'
  | 'deer'
  | 'cow'
  | 'rabbit'
  | 'sheep'
  | 'pig'
  | 'fox'
  | 'duck'
  | 'frog'
  | 'butterfly'
  | 'songbird'
  | 'snail'
  | 'slime'
  | 'koi_fish'
  | 'stone_golem'
  | 'turtle'
  | 'crab'
  | 'owl'
  | 'firefly'
  | 'mountain_goat'
  | 'arctic_fox'
  | 'parrot'
  | 'monkey'
  | 'camel'
  | 'sand_lizard'
  | 'wild_boar'
  | 'wolf'
  | 'honeybee';

export interface WildlifeEntity {
  uid: string;
  kind: WildlifeKind;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  facing: FacingDirection;
  state: 'idle' | 'wander' | 'eat' | 'flee';
  stateTimer: number;
  animTime: number;
  homeWx: number;
  homeWy: number;
  resourceCooldown: number;
  hp: number;
  tamed?: boolean;
  isBaby?: boolean;
  breedCooldown?: number;
  variant?: number;
}

export type VillagerProfession = 'general_trader' | 'farmer' | 'wood_trader' | 'food_trader' | 'tailor' | 'blacksmith';

export type VillagerScheduleState = 'working' | 'wandering' | 'going_home' | 'sleeping' | 'sheltering';

export interface TradeOffer {
  id: string;
  itemId: ItemId;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  maxStock: number;
}

export interface VillagerEntity {
  uid: string;
  name: string;
  profession: VillagerProfession;
  villageId: string;
  biome: BiomeId;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  facing: FacingDirection;
  homeWx: number;
  homeWy: number;
  workWx: number;
  workWy: number;
  scheduleState: VillagerScheduleState;
  stateTimer: number;
  animTime: number;
  offers: TradeOffer[];
}

export interface VillageData {
  uid: string;
  name: string;
  biome: BiomeId;
  cx: number;
  cy: number;
  centerWx: number;
  centerWy: number;
  radius: number;
  discovered: boolean;
  reputation?: number;
}

export interface LandmarkData {
  uid: string;
  kind: LandmarkKind;
  name: string;
  wx: number;
  wy: number;
  chunkX: number;
  chunkY: number;
  discovered: boolean;
  looted: boolean;
}

export interface ChunkData {
  cx: number;
  cy: number;
  tiles: Uint8Array;
  biomes: Uint8Array;
  heights: Int8Array; // -1 deep water basin, 0 shallow basin, 1 lowland, 2 plateau, 3 highland, 4 peak
  ramps: Uint8Array; // 0=none, 1=N, 2=E, 3=S, 4=W, 5=stair_N, 6=stair_E, 7=stair_S, 8=stair_W
  decor: Uint8Array; // surface flora / pebbles / leaf clutter mask
  variant: Uint8Array;
  wetness: Float32Array;
  snowCover: Float32Array;
  nodes: Map<string, ResourceNode>;
  structureUids: Set<string>;
  landmark?: LandmarkData;
  villageId?: string;
  dirtyRender: boolean;
  modified: boolean;
  lastSimTime: number;
  generated: boolean;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  targetX: number;
  targetY: number;
  shakeIntensity: number;
  shakeTimer: number;
}

export interface InputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jumpPressed: boolean;
  actionPressed: boolean;
  actionHeld: boolean;
  secondaryPressed: boolean;
  buildTogglePressed: boolean;
  rotatePressed: boolean;
  cancelPressed: boolean;
  hotbarSelectIndex: number | null;
  pointerWorldX: number | null;
  pointerWorldY: number | null;
  pointerTapped: boolean;
}

export type InteractionKind =
  | 'chop'
  | 'mine'
  | 'gather'
  | 'pick_fruit'
  | 'drink'
  | 'fill_bottle'
  | 'fish'
  | 'board_raft'
  | 'campfire'
  | 'chest'
  | 'workbench'
  | 'station'
  | 'wardrobe'
  | 'signpost'
  | 'waystone'
  | 'rain_barrel'
  | 'composter'
  | 'beacon'
  | 'shelter'
  | 'tent'
  | 'farm'
  | 'landmark'
  | 'talk'
  | 'animal'
  | 'eat'
  | 'build'
  | 'interior_bed'
  | 'interior_lantern'
  | 'interior_chest'
  | 'interior_exit'
  | 'none';

export interface InteractionTarget {
  kind: InteractionKind;
  label: string;
  secondaryKind?: InteractionKind;
  secondaryLabel?: string;
  wx: number;
  wy: number;
  nodeUid?: string;
  structureUid?: string;
  landmarkUid?: string;
  villagerUid?: string;
  wildlifeUid?: string;
  distance: number;
}

export interface ActiveInteriorState {
  structureUid: string;
  kind: 'tent' | 'cottage';
  returnWx: number;
  returnWy: number;
  playerIx: number;
  playerIy: number;
  facing: FacingDirection;
}

export interface PlayerState {
  wx: number;
  wy: number;
  wz: number;
  vz: number;
  groundZ: number;
  isJumping: boolean;
  jumpCooldown: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  landSquashTimer: number;
  vx: number;
  vy: number;
  facing: FacingDirection;
  appearance: CharacterAppearance;
  equipment: EquipmentState;
  stats: PlayerStats;
  xp: number;
  level: number;
  coins: number;
  equippedTool: ToolKind;
  inventory: Inventory;
  isMoving: boolean;
  isSprinting: boolean;
  inWater: boolean;
  waterDepth: 'none' | 'shallow' | 'deep';
  isSwimming: boolean;
  ridingRaft: boolean;
  animState: PlayerAnimState;
  animTime: number;
  actionTimer: number;
  actionCooldown: number;
  hurtTimer: number;
  deathTimer: number;
  respawnWx: number;
  respawnWy: number;
  interactionTarget: InteractionTarget | null;
  inShelter: boolean;
  nearCampfire: boolean;
  currentBiome: BiomeId;
  survivalTimeSeconds: number;
  nightsSurvived: number;
  skills: SkillMap;
  buffs: FoodBuff[];
  discoveredFlora: string[];
  discoveredFish: string[];
}

export interface WeatherData {
  state: WeatherState;
  precipitation: PrecipitationType;
  intensity: number;
  targetIntensity: number;
  transitionTimer: number;
  nextTransitionDuration: number;
  windX: number;
  windY: number;
  lightningFlash: number;
}

export interface QuestObjective {
  id: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  category: 'main' | 'side' | 'repeatable';
  xpReward: number;
  objectives: QuestObjective[];
  completed: boolean;
  unlocked: boolean;
}

export interface ProgressionState {
  discoveredChunks: string[];
  discoveredBiomes: BiomeId[];
  discoveredLandmarks: string[];
  discoveredVillages: string[];
  activatedBeacons: string[];
  totalGathered: number;
  totalCrafted: number;
  totalBuilt: number;
  unlockedRecipes: string[];
}

export interface TutorialState {
  active: boolean;
  completed: boolean;
  skipped: boolean;
  stepIndex: number;
  stepProgress: number;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
  haptics: boolean;
  uiScale: number;
  joystickSensitivity: number;
  buttonSize: number;
  reducedMotion: boolean;
  highContrast: boolean;
  cameraZoomPreset?: 'close' | 'normal' | 'wide';
  pixelDensity?: PixelDensityMode;
  worldPreset?: WorldGenPreset;
}

export interface SerializedChunkMod {
  cx: number;
  cy: number;
  tiles: number[];
  heights?: number[];
  ramps?: number[];
  decor?: number[];
  wetness: number[];
  snowCover: number[];
  nodes: ResourceNode[];
  landmark?: LandmarkData;
  lastSimTime: number;
}

export interface SaveSlotMeta {
  slotIndex: number;
  exists: boolean;
  savedAt: number;
  dayCount: number;
  seed: number;
  biome: BiomeId;
  level: number;
  characterName: string;
}

export interface GameSaveData {
  version: number;
  savedAt: number;
  seed: number;
  worldTime: number;
  dayCount: number;
  season?: SeasonKind;
  weather: WeatherData;
  player: PlayerState;
  structures: WorldStructure[];
  modifiedChunks: SerializedChunkMod[];
  quests: QuestDefinition[];
  progression: ProgressionState;
  tutorial: TutorialState;
  settings: GameSettings;
  villages?: VillageData[];
  villagers?: VillagerEntity[];
  wildlife?: WildlifeEntity[];
  activeInterior?: ActiveInteriorState | null;
}

export type NotificationKind = 'info' | 'pickup' | 'quest' | 'levelup' | 'discovery' | 'warning' | 'save';

export interface NotificationMessage {
  id: string;
  kind: NotificationKind;
  title: string;
  subtitle?: string;
  createdAt: number;
  durationMs: number;
}
