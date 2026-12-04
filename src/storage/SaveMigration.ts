import { HOTBAR_SIZE, INVENTORY_CAPACITY, MAX_INVENTORY_CAPACITY, SAVE_VERSION } from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { createInitialQuests, createInitialSkills } from '../config/progression';
import { GameSaveData, GameSettings, InventorySlot, WeatherState } from '../core/Types';
import { createInitialEquipment, createInitialPlayerState, DEFAULT_APPEARANCE } from '../entities/Player';
import { createDefaultCookingSlots, createDefaultTentInterior } from '../entities/Structure';
import { createInitialProgression } from '../systems/ProgressionSystem';

export function createDefaultSettings(): GameSettings {
  return {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    ambientVolume: 0.65,
    muted: false,
    haptics: true,
    uiScale: 1.0,
    joystickSensitivity: 1.0,
    buttonSize: 1.0,
    reducedMotion: false,
    highContrast: false,
    cameraZoomPreset: 'normal',
    pixelDensity: 'ultra',
    worldPreset: 'classic',
  };
}

export function isValidSaveShape(raw: unknown): raw is Partial<GameSaveData> & { version: number; seed: number } {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.version === 'number' &&
    typeof obj.seed === 'number' &&
    Number.isFinite(obj.seed) &&
    obj.player !== undefined &&
    typeof obj.player === 'object'
  );
}

const VALID_WEATHER_STATES = new Set<WeatherState>([
  'CLEAR',
  'CLOUDY',
  'LIGHT_RAIN',
  'HEAVY_RAIN',
  'STORM',
  'SNOWFALL',
  'SNOWSTORM',
  'FOG',
]);

function normalizeSlot(s: unknown): InventorySlot {
  if (s && typeof s === 'object' && 'itemId' in s) {
    const raw = s as Partial<InventorySlot>;
    const validId = raw.itemId && raw.itemId in ITEM_DEFINITIONS ? raw.itemId : null;
    return {
      itemId: validId,
      count: validId && typeof raw.count === 'number' ? raw.count : 0,
      durability: raw.durability,
      maxDurability: raw.maxDurability,
      charges: raw.charges,
      tintHex: raw.tintHex,
      locked: Boolean(raw.locked),
    };
  }
  return { itemId: null, count: 0 };
}

export function migrateSaveData(raw: unknown): GameSaveData | null {
  if (!isValidSaveShape(raw)) return null;

  const basePlayer = createInitialPlayerState();
  const baseProg = createInitialProgression();
  const baseSettings = createDefaultSettings();

  const data = raw as Partial<GameSaveData>;

  const rawEquip = data.player?.equipment;
  const equipment = {
    ...createInitialEquipment(),
    head: rawEquip?.head ? normalizeSlot(rawEquip.head) : null,
    torso: rawEquip?.torso ? normalizeSlot(rawEquip.torso) : null,
    legs: rawEquip?.legs ? normalizeSlot(rawEquip.legs) : null,
    back: rawEquip?.back ? normalizeSlot(rawEquip.back) : null,
    accessory: rawEquip?.accessory ? normalizeSlot(rawEquip.accessory) : null,
  };
  if (equipment.head && !equipment.head.itemId) equipment.head = null;
  if (equipment.torso && !equipment.torso.itemId) equipment.torso = null;
  if (equipment.legs && !equipment.legs.itemId) equipment.legs = null;
  if (equipment.back && !equipment.back.itemId) equipment.back = null;
  if (equipment.accessory && !equipment.accessory.itemId) equipment.accessory = null;

  const packBonus = equipment.back?.itemId
    ? ITEM_DEFINITIONS[equipment.back.itemId]?.backpackBonusSlots ?? 0
    : 0;
  const targetCapacity = Math.min(MAX_INVENTORY_CAPACITY, INVENTORY_CAPACITY + packBonus);

  // Safely pad inventory slots from v1/v2 (24 slots) or v3 (32 slots) -> v4 (32..48 slots)
  const rawSlots = Array.isArray(data.player?.inventory?.slots)
    ? data.player.inventory.slots
    : basePlayer.inventory.slots;
  const slots: InventorySlot[] = Array.from({ length: targetCapacity }, (_, i) => normalizeSlot(rawSlots[i]));

  const rawSelected = data.player?.inventory?.selectedHotbarIndex ?? 0;
  const selectedHotbarIndex = Math.max(0, Math.min(HOTBAR_SIZE - 1, Math.floor(rawSelected)));

  // Normalize old 'PRECIPITATION' weather state if migrating from v1/v2
  const rawWeather = data.weather;
  const rawWeatherState = (data.weather as { state?: string; precipitation?: string } | undefined)?.state;
  const rawPrecip = (data.weather as { state?: string; precipitation?: string } | undefined)?.precipitation;
  let migratedWeatherState: WeatherState = 'CLEAR';
  if (rawWeatherState) {
    if (rawWeatherState === 'PRECIPITATION') {
      migratedWeatherState = rawPrecip === 'SNOW' ? 'SNOWFALL' : 'LIGHT_RAIN';
    } else if (VALID_WEATHER_STATES.has(rawWeatherState as WeatherState)) {
      migratedWeatherState = rawWeatherState as WeatherState;
    }
  }

  // Ensure quests retain saved progress + append newly introduced v3/v4 quests
  const savedQuests = Array.isArray(data.quests) && data.quests.length > 0 ? data.quests : [];
  const defaultQuests = createInitialQuests();
  const mergedQuests = savedQuests.length > 0 ? savedQuests.map((q) => ({ ...q })) : defaultQuests;
  if (savedQuests.length > 0) {
    const existingIds = new Set(mergedQuests.map((q) => q.id));
    for (const dq of defaultQuests) {
      if (!existingIds.has(dq.id)) {
        mergedQuests.push(dq);
      }
    }
  }

  // Upgrade structures with v3/v4 fields (rotation, campfire cookingSlots, tent/cottage interior, farm/signpost)
  const structures = Array.isArray(data.structures)
    ? data.structures.map((s) => {
        const copy = {
          ...s,
          rotation: typeof s.rotation === 'number' ? s.rotation : 0,
        };
        if (copy.kind === 'campfire' && !copy.cookingSlots) {
          copy.cookingSlots = createDefaultCookingSlots();
        }
        if ((copy.kind === 'tent' || copy.kind === 'cottage') && !copy.tentInterior) {
          copy.tentInterior = createDefaultTentInterior();
        }
        if (copy.kind === 'farm') {
          copy.cropKind = copy.cropKind ?? 'berry';
          copy.watered = Boolean(copy.watered);
        }
        if (copy.kind === 'signpost' && !copy.signText) {
          copy.signText = 'Trail Marker';
        }
        return copy;
      })
    : [];

  const skills = {
    ...createInitialSkills(),
    ...(data.player?.skills ?? {}),
  };

  const migrated: GameSaveData = {
    version: SAVE_VERSION,
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    seed: raw.seed,
    worldTime: typeof data.worldTime === 'number' ? data.worldTime : 0.25,
    dayCount: typeof data.dayCount === 'number' ? data.dayCount : 1,
    season: data.season ?? 'SPRING',
    weather: {
      state: migratedWeatherState,
      precipitation: rawWeather?.precipitation ?? 'NONE',
      intensity: typeof rawWeather?.intensity === 'number' ? rawWeather.intensity : 0,
      targetIntensity: typeof rawWeather?.targetIntensity === 'number' ? rawWeather.targetIntensity : 0,
      transitionTimer: typeof rawWeather?.transitionTimer === 'number' ? rawWeather.transitionTimer : 0,
      nextTransitionDuration: typeof rawWeather?.nextTransitionDuration === 'number' ? rawWeather.nextTransitionDuration : 90,
      windX: typeof rawWeather?.windX === 'number' ? rawWeather.windX : 0.2,
      windY: typeof rawWeather?.windY === 'number' ? rawWeather.windY : 0.5,
      lightningFlash: typeof rawWeather?.lightningFlash === 'number' ? rawWeather.lightningFlash : 0,
    },
    player: {
      ...basePlayer,
      ...data.player,
      wz: typeof data.player?.wz === 'number' ? data.player.wz : 1,
      vz: 0,
      groundZ: typeof data.player?.groundZ === 'number' ? data.player.groundZ : (typeof data.player?.wz === 'number' ? data.player.wz : 1),
      isJumping: false,
      jumpCooldown: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      landSquashTimer: 0,
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...(data.player?.appearance ?? {}),
      },
      equipment,
      coins: typeof data.player?.coins === 'number' ? data.player.coins : basePlayer.coins,
      inWater: Boolean(data.player?.inWater),
      waterDepth: data.player?.waterDepth ?? 'none',
      isSwimming: Boolean(data.player?.isSwimming),
      ridingRaft: Boolean(data.player?.ridingRaft),
      skills,
      buffs: Array.isArray(data.player?.buffs) ? data.player.buffs : [],
      discoveredFlora: Array.isArray(data.player?.discoveredFlora) ? data.player.discoveredFlora : [],
      discoveredFish: Array.isArray(data.player?.discoveredFish) ? data.player.discoveredFish : [],
      stats: {
        ...basePlayer.stats,
        ...(data.player?.stats ?? {}),
        sleep: typeof data.player?.stats?.sleep === 'number' ? data.player.stats.sleep : basePlayer.stats.sleep,
        maxSleep: typeof data.player?.stats?.maxSleep === 'number' ? data.player.stats.maxSleep : basePlayer.stats.maxSleep,
      },
      inventory: {
        hotbarSize: HOTBAR_SIZE,
        capacity: targetCapacity,
        selectedHotbarIndex,
        slots,
      },
    },
    structures,
    modifiedChunks: Array.isArray(data.modifiedChunks) ? data.modifiedChunks : [],
    quests: mergedQuests,
    progression: {
      ...baseProg,
      ...(data.progression ?? {}),
      discoveredVillages: Array.isArray(data.progression?.discoveredVillages)
        ? data.progression.discoveredVillages
        : [],
    },
    tutorial: data.tutorial ?? {
      active: true,
      completed: false,
      skipped: false,
      stepIndex: 0,
      stepProgress: 0,
    },
    settings: {
      ...baseSettings,
      ...(data.settings ?? {}),
      cameraZoomPreset: data.settings?.cameraZoomPreset ?? 'normal',
      pixelDensity: data.settings?.pixelDensity ?? 'ultra',
      worldPreset: data.settings?.worldPreset ?? 'classic',
    },
    villages: Array.isArray(data.villages) ? data.villages : undefined,
    villagers: Array.isArray(data.villagers) ? data.villagers : undefined,
    wildlife: Array.isArray(data.wildlife) ? data.wildlife : undefined,
    activeInterior: data.activeInterior ?? null,
  };

  return migrated;
}
