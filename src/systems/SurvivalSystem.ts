import {
  DEHYDRATION_HP_DRAIN,
  EXHAUSTION_HP_DRAIN,
  HUNGER_BASE_DRAIN,
  HUNGER_DESERT_DAY_DRAIN,
  HYPOTHERMIA_HP_DRAIN,
  SLEEP_BASE_DRAIN,
  SLEEP_NIGHT_DRAIN_MULT,
  SLEEP_STAGE1_THRESHOLD,
  SLEEP_STAGE2_THRESHOLD,
  STARVATION_HP_DRAIN,
  THIRST_BASE_DRAIN,
  THIRST_DESERT_DAY_DRAIN,
  THIRST_SNOW_DRAIN,
  WARMTH_COMFORT_RATE,
  WARMTH_NIGHT_DRAIN,
  WARMTH_SNOW_DRAIN,
  WARMTH_SNOW_NIGHT_DRAIN,
  WARMTH_STORM_DRAIN,
  WARMTH_WATER_DRAIN,
} from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { STRUCTURE_DEFINITIONS } from '../config/structures';
import { EventBus } from '../core/EventBus';
import { PlayerState, SleepDeprivationStage, WeatherData } from '../core/Types';
import { clamp, dist2D } from '../utils/MathUtils';
import { getTimePhase, isPrecipitatingWeather } from '../world/EnvironmentSim';
import { WorldManager } from '../world/WorldManager';
import { GatheringSystem } from './GatheringSystem';
import { InventorySystem } from './InventorySystem';

export function getSleepDeprivationStage(sleep: number): SleepDeprivationStage {
  if (sleep <= 0) return 3;
  if (sleep <= SLEEP_STAGE2_THRESHOLD) return 2;
  if (sleep <= SLEEP_STAGE1_THRESHOLD) return 1;
  return 0;
}

export function getSurvivalSpeedMultiplier(player: PlayerState): number {
  let mult = 1.0;
  if (player.stats.thirst < 10) mult *= 0.72;
  else if (player.stats.thirst < 25) mult *= 0.85;

  const sleepStage = getSleepDeprivationStage(player.stats.sleep);
  if (sleepStage === 1) mult *= 0.94;
  else if (sleepStage === 2) mult *= 0.84;
  else if (sleepStage === 3) mult *= 0.72;

  return mult;
}

export function getStaminaRegenMultiplier(player: PlayerState): number {
  let mult = 1.0;
  if (player.stats.hunger < 25) mult *= 0.55;
  if (player.stats.thirst < 25) mult *= 0.72;
  const sleepStage = getSleepDeprivationStage(player.stats.sleep);
  if (sleepStage === 1) mult *= 0.84;
  else if (sleepStage === 2) mult *= 0.62;
  else if (sleepStage === 3) mult *= 0.4;

  for (const buff of player.buffs ?? []) {
    if (buff.kind === 'stamina') mult *= buff.multiplier;
  }
  return mult;
}

export function getClothingInsulation(player: PlayerState): {
  coldResist: number;
  heatResist: number;
  rainProtect: number;
  lightAura: number;
} {
  let coldResist = 0;
  let heatResist = 0;
  let rainProtect = 0;
  let lightAura = 0;
  const eq = player.equipment;
  if (eq) {
    for (const slot of [eq.head, eq.torso, eq.legs, eq.back, eq.accessory]) {
      if (!slot?.itemId) continue;
      const def = ITEM_DEFINITIONS[slot.itemId];
      if (!def) continue;
      coldResist += def.warmthBonus ?? 0;
      heatResist += def.heatResistBonus ?? 0;
      rainProtect += def.rainProtectBonus ?? 0;
      lightAura += def.lightAuraBonus ?? 0;
    }
  }
  for (const buff of player.buffs ?? []) {
    if (buff.kind === 'warmth') coldResist += 0.28;
  }
  return {
    coldResist: clamp(coldResist, 0, 0.88),
    heatResist: clamp(heatResist, 0, 0.85),
    rainProtect: clamp(rainProtect, 0, 0.9),
    lightAura,
  };
}

export class SurvivalSystem {
  private warnCooldown = 0;

  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly gathering: GatheringSystem,
    private readonly events: EventBus
  ) {}

  update(
    player: PlayerState,
    worldTime: number,
    weather: WeatherData,
    dt: number,
    isInsideTent = false
  ): boolean {
    if (player.deathTimer > 0) {
      player.deathTimer -= dt;
      if (player.deathTimer <= 0) {
        this.respawnPlayer(player);
      }
      return false;
    }

    player.survivalTimeSeconds += dt;
    if (this.warnCooldown > 0) this.warnCooldown -= dt;

    // Tick active food buffs
    if (player.buffs && player.buffs.length > 0) {
      for (let i = player.buffs.length - 1; i >= 0; i--) {
        player.buffs[i].remainingSeconds -= dt;
        if (player.buffs[i].remainingSeconds <= 0) {
          player.buffs.splice(i, 1);
        }
      }
    }

    const phase = getTimePhase(worldTime);
    const isDay = phase === 'MORNING' || phase === 'AFTERNOON';
    const isNight = phase === 'NIGHT' || phase === 'MIDNIGHT';
    const biome = player.currentBiome;

    let nearCampfire = false;
    let inShelter = isInsideTent;
    let warmthGain = 0;
    const isRaining = weather.precipitation === 'RAIN' && isPrecipitatingWeather(weather.state);

    if (!isInsideTent) {
      const scarecrows: { wx: number; wy: number }[] = [];
      for (const s of this.world.structures.values()) {
        if (s.kind === 'scarecrow') scarecrows.push(s);
      }

      for (const s of this.world.structures.values()) {
        const def = STRUCTURE_DEFINITIONS[s.kind];

        if (s.passiveTimer && s.passiveTimer > 0) {
          s.passiveTimer = Math.max(0, s.passiveTimer - dt);
        }

        if (s.kind === 'farm' && (s.growthTimer ?? 0) > 0) {
          const nearScarecrow = scarecrows.some((sc) => dist2D(sc.wx, sc.wy, s.wx, s.wy) <= 4.2);
          const boost = (isRaining ? 1.8 : 1.0) * (s.watered ? 1.8 : 1.0) * (nearScarecrow ? 1.65 : 1.0);
          s.growthTimer = Math.max(0, (s.growthTimer ?? 0) - dt * boost);
        }

        if (s.kind === 'rain_barrel' && isRaining) {
          s.waterLevel = clamp((s.waterLevel ?? 0) + dt * 4, 0, 100);
        }

        const d = dist2D(player.wx, player.wy, s.wx, s.wy);
        if (s.isActive && def.warmthRadius > 0 && d <= def.warmthRadius) {
          if (s.kind === 'campfire' || s.kind === 'furnace') nearCampfire = true;
          warmthGain += def.warmthRate;
        }
        if (def.shelterRadius > 0 && d <= def.shelterRadius) {
          inShelter = true;
        }
      }

      // Check proximity to molten lava crust on volcanic peaks
      const ptx = Math.floor(player.wx);
      const pty = Math.floor(player.wy);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (this.world.getTileAt(ptx + ox, pty + oy) === 22) {
            warmthGain += 14;
            break;
          }
        }
      }
    }

    player.nearCampfire = nearCampfire;
    player.inShelter = inShelter;

    const insulation = getClothingInsulation(player);

    // Hunger drain
    const hungerDrain = biome === 'DESERT' && isDay ? HUNGER_DESERT_DAY_DRAIN : HUNGER_BASE_DRAIN;
    player.stats.hunger = clamp(player.stats.hunger - hungerDrain * dt, 0, player.stats.maxHunger);

    // Thirst drain (heat-resistant clothing slows desert/savanna/jungle evaporation!)
    let thirstDrain = THIRST_BASE_DRAIN;
    if ((biome === 'DESERT' || biome === 'SAVANNA') && isDay) {
      thirstDrain = THIRST_DESERT_DAY_DRAIN * (1 - insulation.heatResist * 0.65);
    } else if (biome === 'SNOW' || biome === 'TAIGA') {
      thirstDrain = THIRST_SNOW_DRAIN;
    } else if (biome === 'JUNGLE' && isDay) {
      thirstDrain = THIRST_BASE_DRAIN * 1.15 * (1 - insulation.heatResist * 0.4);
    }
    player.stats.thirst = clamp(player.stats.thirst - thirstDrain * dt, 0, player.stats.maxThirst);

    // Sleep / Energy drain
    const sleepDrain =
      SLEEP_BASE_DRAIN *
      (isNight ? SLEEP_NIGHT_DRAIN_MULT : 1.0) *
      (isInsideTent ? 0.25 : inShelter ? 0.65 : 1.0);
    player.stats.sleep = clamp(player.stats.sleep - sleepDrain * dt, 0, player.stats.maxSleep);

    // Warmth simulation with cold/rain clothing & water chill
    let warmthDrain = 0;
    if (biome === 'SNOW' || biome === 'TAIGA') {
      const baseSnow = isNight ? WARMTH_SNOW_NIGHT_DRAIN : WARMTH_SNOW_DRAIN;
      warmthDrain = biome === 'TAIGA' ? baseSnow * 0.72 : baseSnow;
    } else if (isNight) {
      warmthDrain = WARMTH_NIGHT_DRAIN * (phase === 'MIDNIGHT' ? 1.25 : 1.0);
    }

    if (isPrecipitatingWeather(weather.state) && !inShelter) {
      warmthDrain += WARMTH_STORM_DRAIN * weather.intensity * (1 - insulation.rainProtect);
    }

    if (player.inWater && !player.ridingRaft && !isInsideTent) {
      warmthDrain += WARMTH_WATER_DRAIN * (player.isSwimming ? 1.2 : 0.75) * (1 - insulation.coldResist * 0.45);
    }

    warmthDrain *= 1 - insulation.coldResist;

    if (player.equippedTool === 'torch') {
      warmthDrain *= 0.45;
      this.inventory.damageSelectedTool(player, dt * 0.5);
    }

    if (inShelter) {
      warmthDrain *= 0.25;
    }

    if (warmthGain > 0) {
      player.stats.warmth = clamp(player.stats.warmth + (warmthGain - warmthDrain) * dt, 0, player.stats.maxWarmth);
    } else if (warmthDrain > 0) {
      player.stats.warmth = clamp(player.stats.warmth - warmthDrain * dt, 0, player.stats.maxWarmth);
    } else {
      player.stats.warmth = clamp(player.stats.warmth + WARMTH_COMFORT_RATE * dt, 0, player.stats.maxWarmth);
    }

    let hpLoss = 0;
    let dangerReason = '';
    if (player.stats.hunger <= 0) {
      hpLoss += STARVATION_HP_DRAIN;
      dangerReason = 'Starving';
    }
    if (player.stats.thirst <= 0) {
      hpLoss += DEHYDRATION_HP_DRAIN;
      dangerReason = dangerReason ? `${dangerReason} & Dehydrated` : 'Dehydrated';
    }
    if (player.stats.warmth <= 0) {
      hpLoss += HYPOTHERMIA_HP_DRAIN;
      dangerReason = dangerReason ? `${dangerReason} & Freezing` : 'Freezing';
    }
    if (getSleepDeprivationStage(player.stats.sleep) === 3) {
      hpLoss += EXHAUSTION_HP_DRAIN;
      dangerReason = dangerReason ? `${dangerReason} & Exhausted` : 'Exhausted';
    }

    if (hpLoss > 0) {
      player.stats.health = clamp(player.stats.health - hpLoss * dt, 0, player.stats.maxHealth);
      if (this.warnCooldown <= 0) {
        this.warnCooldown = 5;
        player.hurtTimer = 0.25;
        this.events.emit('player:damaged', { amount: hpLoss, reason: dangerReason });
        this.events.emit('audio:play', { sound: 'damage' });
        this.events.emit('ui:notify', {
          kind: 'warning',
          title: dangerReason,
          subtitle: 'Health is dropping!',
        });
      }
    } else if (
      player.stats.hunger > 60 &&
      player.stats.thirst > 60 &&
      player.stats.warmth > 50 &&
      player.stats.sleep > 25 &&
      player.stats.health < player.stats.maxHealth
    ) {
      player.stats.health = clamp(player.stats.health + 0.9 * dt, 0, player.stats.maxHealth);
    }

    if (player.stats.health <= 0) {
      this.handleDeath(player);
      return true;
    }
    return false;
  }

  private handleDeath(player: PlayerState): void {
    player.stats.health = 0;
    player.deathTimer = 2.0;
    player.animState = 'death';

    const dropped = this.inventory.dropPercentRawMaterials(player.inventory, 0.3);
    for (let i = 0; i < dropped.length; i++) {
      this.gathering.spawnDrop(dropped[i].itemId, dropped[i].count, player.wx, player.wy, i);
    }

    this.events.emit('player:died', { wx: player.wx, wy: player.wy });
    this.events.emit('audio:play', { sound: 'damage' });
  }

  private respawnPlayer(player: PlayerState): void {
    player.wx = player.respawnWx;
    player.wy = player.respawnWy;
    player.vx = 0;
    player.vy = 0;
    player.deathTimer = 0;
    player.animState = 'respawn';
    player.stats.health = 85;
    player.stats.hunger = 75;
    player.stats.thirst = 75;
    player.stats.warmth = 90;
    player.stats.sleep = 90;
    player.stats.stamina = player.stats.maxStamina;

    this.events.emit('player:respawned', { wx: player.wx, wy: player.wy });
    this.events.emit('ui:notify', {
      kind: 'info',
      title: 'Recovered at Safe Haven',
      subtitle: '30% of unlocked raw supplies were left where you fell',
    });
  }
}
