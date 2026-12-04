import { BIOME_DEFINITIONS, byteToBiomeId } from '../config/biomes';
import { CHUNK_SIZE, DAY_DURATION_SECONDS } from '../config/constants';
import { EventBus } from '../core/EventBus';
import {
  BiomeId,
  ChunkData,
  PrecipitationType,
  SeasonKind,
  TileId,
  TimePhase,
  WeatherData,
  WeatherState,
} from '../core/Types';
import { createResourceNode, NODE_SPECS } from '../entities/ResourceNode';
import { hashFloat } from '../utils/Hash';
import { clamp } from '../utils/MathUtils';
import { WorldManager } from './WorldManager';

/**
 * 24-hour mapping (worldTime 0..1 where 0.0 = 00:00 Midnight, 0.25 = 06:00, 0.50 = 12:00, 0.75 = 18:00):
 * - Morning:   05:00 - 10:00 (0.2083 .. 0.4167)
 * - Afternoon: 10:00 - 16:00 (0.4167 .. 0.6667)
 * - Evening:   16:00 - 19:00 (0.6667 .. 0.7917)
 * - Night:     19:00 - 23:00 (0.7917 .. 0.9583)
 * - Midnight:  23:00 - 05:00 (0.9583 .. 1.0 & 0.0 .. 0.2083)
 */
export function getTimePhase(worldTime: number): TimePhase {
  const t = ((worldTime % 1) + 1) % 1;
  if (t >= 5 / 24 && t < 10 / 24) return 'MORNING';
  if (t >= 10 / 24 && t < 16 / 24) return 'AFTERNOON';
  if (t >= 16 / 24 && t < 19 / 24) return 'EVENING';
  if (t >= 19 / 24 && t < 23 / 24) return 'NIGHT';
  return 'MIDNIGHT';
}

export function formatWorldClock(worldTime: number): string {
  const t = ((worldTime % 1) + 1) % 1;
  const totalMinutes = Math.floor(t * 24 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = Math.floor(totalMinutes % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTimePhaseLabel(phase: TimePhase): string {
  return phase[0] + phase.slice(1).toLowerCase();
}

export function isRainWeather(state: WeatherState): boolean {
  return state === 'LIGHT_RAIN' || state === 'HEAVY_RAIN' || state === 'STORM';
}

export function isSnowWeather(state: WeatherState): boolean {
  return state === 'SNOWFALL' || state === 'SNOWSTORM';
}

export function isPrecipitatingWeather(state: WeatherState): boolean {
  return isRainWeather(state) || isSnowWeather(state);
}

export class EnvironmentSim {
  private chunkCursor = 0;
  private simAccumulator = 0;
  private totalSimTime = 0;

  constructor(
    private readonly world: WorldManager,
    private readonly events: EventBus
  ) {}

  getAmbientTemperature(
    biome: BiomeId,
    worldTime: number,
    weather: WeatherData,
    season: SeasonKind = 'SPRING'
  ): number {
    const base = BIOME_DEFINITIONS[biome].ambientTemp;
    const phase = getTimePhase(worldTime);
    let mod = 0;
    if (season === 'WINTER') mod -= 7;
    else if (season === 'SUMMER') mod += 4;
    else if (season === 'AUTUMN') mod -= 2;

    if (phase === 'MIDNIGHT') mod -= 12;
    else if (phase === 'NIGHT') mod -= 9;
    else if (phase === 'MORNING' || phase === 'EVENING') mod -= 3;
    if (weather.state === 'LIGHT_RAIN' || weather.state === 'FOG') mod -= 3;
    if (weather.state === 'HEAVY_RAIN' || weather.state === 'SNOWFALL') mod -= 5;
    if (weather.state === 'STORM' || weather.state === 'SNOWSTORM') mod -= 8;
    return base + mod;
  }

  getPrecipitationForBiome(
    biome: BiomeId,
    weather: WeatherData,
    worldTime: number,
    season: SeasonKind = 'SPRING'
  ): PrecipitationType {
    if (!isPrecipitatingWeather(weather.state)) {
      return 'NONE';
    }
    const temp = this.getAmbientTemperature(biome, worldTime, weather, season);
    if (biome === 'SNOW' || isSnowWeather(weather.state) || temp <= 0) {
      return 'SNOW';
    }
    return 'RAIN';
  }

  update(
    dt: number,
    worldTimeObj: { worldTime: number; dayCount: number },
    weather: WeatherData,
    playerBiome: BiomeId,
    season: SeasonKind = 'SPRING'
  ): { nightSurvived: boolean } {
    this.totalSimTime += dt;
    let nightSurvived = false;

    const prevTime = worldTimeObj.worldTime;
    const nextTime = prevTime + dt / DAY_DURATION_SECONDS;
    worldTimeObj.worldTime = nextTime >= 1 ? nextTime % 1 : nextTime;

    // Crossing morning threshold (05:00 = 5/24) counts as surviving a night
    const dawnMark = 5 / 24;
    if (prevTime < dawnMark && worldTimeObj.worldTime >= dawnMark) {
      worldTimeObj.dayCount += 1;
      nightSurvived = true;
      this.events.emit('night:survived', { dayCount: worldTimeObj.dayCount });
    }

    // Deterministic weather transitions
    weather.transitionTimer += dt;
    if (weather.transitionTimer >= weather.nextTransitionDuration) {
      weather.transitionTimer = 0;
      const stepIndex = Math.floor(this.totalSimTime / 30) + worldTimeObj.dayCount * 31;
      this.transitionWeather(weather, playerBiome, stepIndex, season);
    }

    // Smooth intensity ramp
    const diff = weather.targetIntensity - weather.intensity;
    weather.intensity += diff * Math.min(1, dt * 0.65);

    if (weather.lightningFlash > 0) {
      weather.lightningFlash = Math.max(0, weather.lightningFlash - dt * 3.5);
    } else if (
      (weather.state === 'STORM' || weather.state === 'SNOWSTORM') &&
      hashFloat(this.world.seed, Math.floor(this.totalSimTime * 10), 11, 55) < 0.008
    ) {
      weather.lightningFlash = 0.85;
    }

    weather.precipitation = this.getPrecipitationForBiome(playerBiome, weather, worldTimeObj.worldTime, season);

    // Update node visual/fall/fruit timers across loaded chunks
    for (const chunk of this.world.chunks.values()) {
      for (const node of chunk.nodes.values()) {
        if (node.shakeTimer > 0) node.shakeTimer = Math.max(0, node.shakeTimer - dt);
        if (node.flashTimer > 0) node.flashTimer = Math.max(0, node.flashTimer - dt);
        if (node.fallTimer && node.fallTimer > 0) node.fallTimer = Math.max(0, node.fallTimer - dt);
      }
    }

    // Controlled lower-frequency environmental simulation (5 Hz, up to 2 chunks per tick)
    this.simAccumulator += dt;
    if (this.simAccumulator >= 0.20) {
      this.simAccumulator -= 0.20;
      this.stepChunkEnvironment(worldTimeObj.worldTime, weather, season);
    }

    return { nightSurvived };
  }

  transitionWeather(
    weather: WeatherData,
    biome: BiomeId,
    stepIndex: number,
    season: SeasonKind = 'SPRING'
  ): void {
    const r = hashFloat(this.world.seed, stepIndex, 17, 404);
    const durRoll = hashFloat(this.world.seed, stepIndex, 23, 405);
    weather.nextTransitionDuration = 65 + durRoll * 85;

    let nextState: WeatherState = 'CLEAR';
    if (biome === 'DESERT' || biome === 'SAVANNA') {
      const clearCap = season === 'SUMMER' ? 0.68 : season === 'WINTER' ? 0.50 : 0.56;
      if (r < (biome === 'SAVANNA' ? clearCap - 0.06 : clearCap)) nextState = 'CLEAR';
      else if (r < 0.80) nextState = 'CLOUDY';
      else if (r < 0.90) nextState = 'FOG';
      else if (r < 0.96) nextState = 'LIGHT_RAIN';
      else nextState = 'STORM';
    } else if (biome === 'SNOW' || biome === 'TAIGA' || (season === 'WINTER' && biome !== 'JUNGLE')) {
      if (r < (biome === 'TAIGA' ? 0.34 : 0.28)) nextState = 'CLEAR';
      else if (r < 0.50) nextState = 'CLOUDY';
      else if (r < 0.62) nextState = 'FOG';
      else if (r < 0.86) nextState = 'SNOWFALL';
      else nextState = 'SNOWSTORM';
    } else if (biome === 'JUNGLE' || biome === 'SWAMP') {
      if (r < (biome === 'SWAMP' ? 0.22 : 0.28)) nextState = 'CLEAR';
      else if (r < (biome === 'SWAMP' ? 0.56 : 0.48)) nextState = 'FOG';
      else if (r < 0.74) nextState = 'LIGHT_RAIN';
      else if (r < 0.90) nextState = 'HEAVY_RAIN';
      else nextState = 'STORM';
    } else {
      const clearCap = season === 'SUMMER' ? 0.50 : season === 'AUTUMN' ? 0.32 : 0.40;
      const fogCap = season === 'AUTUMN' ? 0.72 : 0.66;
      if (r < clearCap) nextState = 'CLEAR';
      else if (r < 0.58) nextState = 'CLOUDY';
      else if (r < fogCap) nextState = 'FOG';
      else if (r < 0.82) nextState = 'LIGHT_RAIN';
      else if (r < 0.92) nextState = 'HEAVY_RAIN';
      else nextState = 'STORM';
    }

    if (nextState !== weather.state) {
      weather.state = nextState;
      weather.targetIntensity =
        nextState === 'CLEAR'
          ? 0
          : nextState === 'CLOUDY' || nextState === 'FOG'
            ? 0.38
            : nextState === 'LIGHT_RAIN'
              ? 0.6
              : nextState === 'HEAVY_RAIN' || nextState === 'SNOWFALL'
                ? 0.82
                : 1.0;
      weather.windX = (hashFloat(this.world.seed, stepIndex, 31, 406) - 0.5) * 1.5;
      weather.windY = 0.4 + hashFloat(this.world.seed, stepIndex, 37, 407) * 0.6;
      this.events.emit('weather:changed', { state: nextState });
    }
  }

  private stepChunkEnvironment(worldTime: number, weather: WeatherData, season: SeasonKind = 'SPRING'): void {
    const chunkList = Array.from(this.world.chunks.values());
    if (chunkList.length === 0) return;

    const batchSize = Math.min(2, chunkList.length);
    for (let i = 0; i < batchSize; i++) {
      const idx = (this.chunkCursor + i) % chunkList.length;
      const chunk = chunkList[idx];
      const elapsed = Math.min(12, Math.max(0.2, this.totalSimTime - chunk.lastSimTime));
      chunk.lastSimTime = this.totalSimTime;
      this.simulateChunk(chunk, elapsed, worldTime, weather, season);
    }
    this.chunkCursor = (this.chunkCursor + batchSize) % chunkList.length;
  }

  simulateChunk(
    chunk: ChunkData,
    elapsed: number,
    worldTime: number,
    weather: WeatherData,
    season: SeasonKind = 'SPRING'
  ): void {
    const phase = getTimePhase(worldTime);
    const isWarmDay = phase === 'MORNING' || phase === 'AFTERNOON';
    const isColdNight = phase === 'NIGHT' || phase === 'MIDNIGHT';
    const isRainingOrSnowing = isPrecipitatingWeather(weather.state);
    let dirtyTiles = false;

    for (let i = 0; i < CHUNK_SIZE * CHUNK_SIZE; i++) {
      const tile = chunk.tiles[i] as TileId;
      const biome = byteToBiomeId(chunk.biomes[i]);
      const precip = this.getPrecipitationForBiome(biome, weather, worldTime, season);
      const evapRate = BIOME_DEFINITIONS[biome].evaporationRate * (season === 'SUMMER' ? 1.25 : season === 'WINTER' ? 0.6 : 1);

      if (tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER) {
        chunk.wetness[i] = 1;
        if (tile === TileId.SHALLOW_WATER && (biome === 'SNOW' || season === 'WINTER') && isColdNight) {
          const roll = hashFloat(
            this.world.seed,
            chunk.cx * 16 + (i & 15),
            chunk.cy * 16 + (i >> 4),
            Math.floor(this.totalSimTime)
          );
          if (roll < 0.04 * elapsed) {
            chunk.tiles[i] = TileId.ICE;
            dirtyTiles = true;
            chunk.modified = true;
          }
        }
        continue;
      }

      if (tile === TileId.ICE && biome !== 'SNOW' && season !== 'WINTER' && isWarmDay) {
        const roll = hashFloat(this.world.seed, i, chunk.cx, Math.floor(this.totalSimTime));
        if (roll < 0.05 * elapsed) {
          chunk.tiles[i] = TileId.SHALLOW_WATER;
          chunk.wetness[i] = 1;
          dirtyTiles = true;
          chunk.modified = true;
        }
        continue;
      }

      // Wetness simulation
      if (isRainingOrSnowing && precip === 'RAIN') {
        chunk.wetness[i] = clamp(chunk.wetness[i] + 0.065 * weather.intensity * elapsed, 0, 1);
      } else {
        chunk.wetness[i] = clamp(chunk.wetness[i] - evapRate * elapsed, 0, 1);
      }

      // Snow cover accumulation and melting
      if (isRainingOrSnowing && precip === 'SNOW') {
        chunk.snowCover[i] = clamp(chunk.snowCover[i] + 0.055 * weather.intensity * elapsed, 0, 1);
      } else if (biome !== 'SNOW' && season !== 'WINTER' && isWarmDay) {
        const prevSnow = chunk.snowCover[i];
        chunk.snowCover[i] = clamp(prevSnow - 0.04 * elapsed, 0, 1);
        if (prevSnow > 0 && chunk.snowCover[i] < prevSnow) {
          chunk.wetness[i] = clamp(chunk.wetness[i] + 0.025 * elapsed, 0, 1);
        }
      }

      // Rare desert flower bloom after rainfall
      if (
        biome === 'DESERT' &&
        tile === TileId.DESERT_SAND &&
        chunk.wetness[i] > 0.55 &&
        chunk.nodes.size < 22
      ) {
        const lx = i % CHUNK_SIZE;
        const ly = Math.floor(i / CHUNK_SIZE);
        const tx = chunk.cx * CHUNK_SIZE + lx;
        const ty = chunk.cy * CHUNK_SIZE + ly;
        const uid = `node_${tx}_${ty}`;
        if (!chunk.nodes.has(uid) && hashFloat(this.world.seed, tx, ty, Math.floor(this.totalSimTime / 10)) < 0.015) {
          const bloom = createResourceNode(uid, 'desert_bloom', tx + 0.5, ty + 0.5);
          chunk.nodes.set(uid, bloom);
          this.world.nodeGrid.insert(bloom);
          chunk.modified = true;
        }
      }
    }

    if (dirtyTiles) {
      chunk.dirtyRender = true;
    }

    // Regrow depleted resource nodes & fruit on intact fruit trees
    for (const node of chunk.nodes.values()) {
      if (!node.harvestable) {
        let rate = 1;
        if (node.kind === 'berry_bush' && isRainingOrSnowing && weather.precipitation === 'RAIN') {
          rate = 2.0;
        }
        node.regrowTimer -= elapsed * rate;
        if (node.regrowTimer <= 0) {
          node.harvestable = true;
          node.hp = NODE_SPECS[node.kind].maxHp;
          node.regrowTimer = 0;
          if (NODE_SPECS[node.kind].handFruitItem) {
            node.fruitReady = true;
            node.fruitRegrowTimer = 0;
          }
          chunk.modified = true;
        }
      } else if (node.fruitReady === false && (node.fruitRegrowTimer ?? 0) > 0) {
        const rainRate = isRainingOrSnowing && weather.precipitation === 'RAIN' ? 1.5 : 1.0;
        node.fruitRegrowTimer = Math.max(0, (node.fruitRegrowTimer ?? 0) - elapsed * rainRate);
        if (node.fruitRegrowTimer <= 0) {
          node.fruitReady = true;
          chunk.modified = true;
        }
      }
    }
  }
}
