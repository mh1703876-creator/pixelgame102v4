import { HOTBAR_SIZE, INVENTORY_CAPACITY } from '../config/constants';
import { createInitialSkills } from '../config/progression';
import { CharacterAppearance, EquipmentState, InventorySlot, PlayerState } from '../core/Types';

export const SKIN_TONES = [
  '#fde0c8',
  '#f4c7a5',
  '#e3a881',
  '#c9855a',
  '#9e603d',
  '#6e4028',
];

export const HAIR_COLORS = [
  '#38261a',
  '#684327',
  '#b57c3a',
  '#e3bd64',
  '#a83d2c',
  '#222733',
  '#c8ced8',
  '#d4769c',
  '#3e8f7b',
  '#6854a8',
];

export const EYE_COLORS = ['#222533', '#2e6b4f', '#3b6cb8', '#704427', '#7b4899'];

export const OUTFIT_COLORS = [
  '#3e78a6',
  '#b5443a',
  '#418752',
  '#c9862d',
  '#6b4c9e',
  '#d16d91',
  '#36434d',
  '#a66a3c',
];

export const HAIRSTYLE_NAMES = [
  'Traveler Part',
  'Spiky Crop',
  'Long Flowing',
  'Cozy Bob',
  'Twin Pigtails',
  'High Ponytail',
  'Wavy Curls',
  'Hooded Bangs',
  'Top Bun',
  'Slick Back',
  'Wind-Tossed',
  'Braided Crown',
];

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  skinTone: '#f4c7a5',
  eyeColor: '#222533',
  eyeStyle: 'bright',
  hairStyle: 0,
  hairColor: '#5c3c24',
  facialStyle: 'none',
  outfitColor: '#3e78a6',
  accentColor: '#d99848',
  presetName: 'Frontier Explorer',
};

export const CHARACTER_PRESETS: CharacterAppearance[] = [
  { ...DEFAULT_APPEARANCE },
  {
    skinTone: '#c9855a',
    eyeColor: '#2e6b4f',
    eyeStyle: 'calm',
    hairStyle: 5,
    hairColor: '#222733',
    facialStyle: 'freckles',
    outfitColor: '#418752',
    accentColor: '#e3a634',
    presetName: 'Jungle Ranger',
  },
  {
    skinTone: '#fde0c8',
    eyeColor: '#3b6cb8',
    eyeStyle: 'round',
    hairStyle: 4,
    hairColor: '#b57c3a',
    facialStyle: 'blush',
    outfitColor: '#b5443a',
    accentColor: '#f2e4c9',
    presetName: 'Cozy Farmer',
  },
  {
    skinTone: '#9e603d',
    eyeColor: '#704427',
    eyeStyle: 'bright',
    hairStyle: 1,
    hairColor: '#38261a',
    facialStyle: 'beard',
    outfitColor: '#36434d',
    accentColor: '#d97a38',
    presetName: 'Mountain Smith',
  },
];

export function createInitialEquipment(): EquipmentState {
  return {
    head: null,
    torso: null,
    legs: null,
    back: null,
    accessory: null,
  };
}

export function createInitialPlayerState(appearance: CharacterAppearance = DEFAULT_APPEARANCE): PlayerState {
  const capacity = INVENTORY_CAPACITY;
  const hotbarSize = HOTBAR_SIZE;
  const slots: InventorySlot[] = Array.from({ length: capacity }, () => ({
    itemId: null,
    count: 0,
  }));

  // Starter provisions: Waterskin (2 charges), 2 Wild Berries, 1 Empty Bottle
  slots[0] = { itemId: 'water_container', count: 1, charges: 2 };
  slots[1] = { itemId: 'berry', count: 2 };
  slots[2] = { itemId: 'empty_bottle', count: 1 };

  return {
    wx: 0.5,
    wy: 0.5,
    wz: 1,
    vz: 0,
    groundZ: 1,
    isJumping: false,
    jumpCooldown: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    landSquashTimer: 0,
    vx: 0,
    vy: 0,
    facing: 'S',
    appearance: { ...appearance },
    equipment: createInitialEquipment(),
    stats: {
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      hunger: 100,
      maxHunger: 100,
      thirst: 100,
      maxThirst: 100,
      warmth: 100,
      maxWarmth: 100,
      sleep: 100,
      maxSleep: 100,
    },
    xp: 0,
    level: 1,
    coins: 25,
    equippedTool: 'none',
    inventory: {
      slots,
      hotbarSize,
      capacity,
      selectedHotbarIndex: 0,
    },
    isMoving: false,
    isSprinting: false,
    inWater: false,
    waterDepth: 'none',
    isSwimming: false,
    ridingRaft: false,
    animState: 'idle',
    animTime: 0,
    actionTimer: 0,
    actionCooldown: 0,
    hurtTimer: 0,
    deathTimer: 0,
    respawnWx: 0.5,
    respawnWy: 0.5,
    interactionTarget: null,
    inShelter: false,
    nearCampfire: false,
    currentBiome: 'NORMAL',
    survivalTimeSeconds: 0,
    nightsSurvived: 0,
    skills: createInitialSkills(),
    buffs: [],
    discoveredFlora: [],
    discoveredFish: [],
  };
}
