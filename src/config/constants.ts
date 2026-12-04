export const CHUNK_SIZE = 16;
export const ACTIVE_CHUNK_RADIUS = 2; // 5x5 grid
export const RETENTION_CHUNK_RADIUS = 4;

export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = 32;
export const HALF_H = 16;
export const ELEVATION_PX = 14;
export const WATER_RECESS_SHALLOW = -0.35;
export const WATER_RECESS_DEEP = -0.65;
export const ATLAS_SCALE = 2; // +100% logical pixel art density (128x64 tiles, 56x56+ sprites)

export const JUMP_VELOCITY = 7.8;
export const JUMP_GRAVITY = 22.5;
export const JUMP_STAMINA_COST = 6.5;
export const JUMP_COOLDOWN_SEC = 0.14;
export const COYOTE_TIME_SEC = 0.12;
export const JUMP_BUFFER_SEC = 0.12;
export const MAX_JUMP_HEIGHT_GAP = 1;
export const SEASON_LENGTH_DAYS = 5;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;
export const MAX_CATCHUP_STEPS = 5;

// 10 real-time minutes = 24 in-game hours (600 seconds per full day cycle)
export const DAY_DURATION_SECONDS = 600;
export const INITIAL_WORLD_TIME = 0.25; // 06:00 Morning start

export const HOTBAR_SIZE = 8;
export const INVENTORY_CAPACITY = 32; // Base: 8 hand slots + 24 backpack slots (upgradeable up to 48)
export const MAX_INVENTORY_CAPACITY = 48;
export const MAX_ITEM_STACK = 64;

export const PLAYER_COLLISION_RADIUS = 0.24; // Slightly slimmer for responsive jungle/cliff navigation
export const PLAYER_BASE_SPEED = 3.9;
export const PLAYER_SPRINT_MULT = 1.52;
export const PLAYER_WADE_SPEED_MULT = 0.72;
export const PLAYER_SWIM_SPEED_MULT = 0.56;
export const RAFT_WATER_SPEED_MULT = 1.38;
export const PLAYER_ACCEL = 22;
export const PLAYER_DECEL = 18;
export const BASE_INTERACTION_RANGE = 1.85;
export const BASE_PICKUP_RANGE = 1.35;
export const TOOL_COOLDOWN_SECONDS = 0.28;

export const STAMINA_SPRINT_DRAIN = 18;
export const STAMINA_SWING_COST = 7;
export const STAMINA_SWIM_DRAIN = 8.5;
export const STAMINA_REGEN_RATE = 22;

export const SWIM_DROWN_HP_DRAIN = 3.2;

export const HUNGER_BASE_DRAIN = 0.26;
export const HUNGER_DESERT_DAY_DRAIN = 0.42;

export const THIRST_BASE_DRAIN = 0.24;
export const THIRST_DESERT_DAY_DRAIN = 0.45;
export const THIRST_SNOW_DRAIN = 0.17;

export const SLEEP_BASE_DRAIN = 0.13;
export const SLEEP_NIGHT_DRAIN_MULT = 1.32;
export const SLEEP_STAGE1_THRESHOLD = 35;
export const SLEEP_STAGE2_THRESHOLD = 18;

export const WARMTH_COMFORT_RATE = 6;
export const WARMTH_NIGHT_DRAIN = 1.0;
export const WARMTH_SNOW_DRAIN = 2.2;
export const WARMTH_SNOW_NIGHT_DRAIN = 3.4;
export const WARMTH_STORM_DRAIN = 1.4;
export const WARMTH_WATER_DRAIN = 1.9;

export const STARVATION_HP_DRAIN = 2.0;
export const DEHYDRATION_HP_DRAIN = 2.3;
export const HYPOTHERMIA_HP_DRAIN = 1.8;
export const EXHAUSTION_HP_DRAIN = 0.9;

export const PARTICLE_POOL_SIZE = 220;
export const DROPPED_ITEM_POOL_SIZE = 128;
export const FOOTPRINT_POOL_SIZE = 140;

export const SAVE_VERSION = 4;
export const SAVE_SLOTS_COUNT = 5;
export const DB_NAME = 'PixelFrontierDB';
export const DB_VERSION = 1;
export const AUTOSAVE_INTERVAL_SECONDS = 45;

export const XP_REWARDS = {
  NEW_CHUNK: 15,
  NEW_BIOME: 30,
  GATHER: 5,
  CRAFT: 20,
  SURVIVE_NIGHT: 45,
  ACTIVATE_BEACON: 100,
  LANDMARK: 50,
  DISCOVER_VILLAGE: 75,
  TRADE: 10,
  FISH: 18,
  HARVEST_CROP: 12,
  COOK: 12,
  TAME: 25,
} as const;
