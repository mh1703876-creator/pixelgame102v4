import { GameSettings, WeatherData } from '../core/Types';
import { getTimePhase, isPrecipitatingWeather } from '../world/EnvironmentSim';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;

  private initialized = false;
  private settings: GameSettings;
  private lastPlayed = new Map<string, number>();
  private ambientChirpTimer = 4;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.startAmbientNoise();
        this.applyVolumes();
        this.initialized = true;
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(this.settings.ambientVolume * 0.25, now, 0.1);
  }

  private startAmbientNoise(): void {
    if (!this.ctx || !this.ambientGain) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start();
    this.ambientSource = src;
    this.ambientFilter = filter;
  }

  updateAmbient(weather: WeatherData, nearCampfire: boolean, worldTime = 0.35, dt = 1 / 60): void {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    let freq = 260;
    let level = 0.08;

    if (isPrecipitatingWeather(weather.state)) {
      freq = weather.precipitation === 'RAIN'
        ? weather.state === 'STORM' ? 1750 : 1150
        : weather.state === 'SNOWSTORM' ? 680 : 450;
      level = (weather.state === 'STORM' || weather.state === 'SNOWSTORM' ? 0.42 : 0.26) * Math.max(0.35, weather.intensity);
    } else if (nearCampfire) {
      freq = 640;
      level = 0.16;
    } else if (weather.state === 'CLOUDY' || weather.state === 'FOG') {
      freq = 320;
      level = 0.12;
    }

    this.ambientFilter.frequency.setTargetAtTime(freq, now, 0.35);
    this.ambientGain.gain.setTargetAtTime(
      this.settings.ambientVolume * level,
      now,
      0.35
    );

    // Subtle organic ambient chirps (daytime birds, night crickets)
    if (!this.settings.muted && !isPrecipitatingWeather(weather.state)) {
      this.ambientChirpTimer -= dt;
      if (this.ambientChirpTimer <= 0) {
        this.ambientChirpTimer = 5.5 + Math.random() * 6;
        const phase = getTimePhase(worldTime);
        if (phase === 'MORNING' || phase === 'AFTERNOON') {
          this.tone(1320, 1780, 0.055, 'sine', 0.03 * this.settings.ambientVolume, now);
          this.tone(1540, 1920, 0.05, 'sine', 0.025 * this.settings.ambientVolume, now + 0.08);
        } else if (phase === 'EVENING' || phase === 'NIGHT') {
          this.tone(2400, 2450, 0.03, 'triangle', 0.02 * this.settings.ambientVolume, now);
          this.tone(2420, 2460, 0.03, 'triangle', 0.02 * this.settings.ambientVolume, now + 0.06);
        }
      }
    }
  }

  play(sound: string): void {
    if (this.settings.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Per-sound throttle prevents audio stacking
    const nowMs = performance.now();
    const minGap = sound.startsWith('footstep') ? 110 : 45;
    const prev = this.lastPlayed.get(sound) ?? 0;
    if (nowMs - prev < minGap) return;
    this.lastPlayed.set(sound, nowMs);

    const now = this.ctx.currentTime;
    switch (sound) {
      case 'chop':
        this.tone(155, 72, 0.09, 'triangle', 0.32, now);
        this.haptic(14);
        break;
      case 'tree_fall':
        this.tone(180, 52, 0.28, 'triangle', 0.34, now);
        this.tone(110, 48, 0.22, 'sawtooth', 0.14, now + 0.14);
        this.haptic([18, 30, 25]);
        break;
      case 'mine':
        this.tone(720, 290, 0.11, 'square', 0.18, now);
        this.haptic(18);
        break;
      case 'rock_crack':
        this.tone(540, 140, 0.2, 'square', 0.22, now);
        this.haptic(26);
        break;
      case 'gather':
        this.tone(360, 510, 0.07, 'sine', 0.16, now);
        break;
      case 'pickup':
        this.tone(520, 880, 0.09, 'sine', 0.22, now);
        break;
      case 'craft':
        this.tone(330, 440, 0.08, 'triangle', 0.25, now);
        this.tone(440, 660, 0.12, 'triangle', 0.22, now + 0.07);
        this.haptic(20);
        break;
      case 'cook_done':
        this.tone(587, 587, 0.07, 'sine', 0.18, now);
        this.tone(880, 880, 0.14, 'sine', 0.2, now + 0.07);
        break;
      case 'eat':
        this.tone(240, 170, 0.07, 'sine', 0.2, now);
        break;
      case 'water':
      case 'splash':
        this.tone(420, 680, 0.14, 'sine', 0.2, now);
        break;
      case 'swim_stroke':
        this.tone(190, 290, 0.11, 'sine', 0.12, now);
        break;
      case 'fish_cast':
        this.tone(540, 260, 0.14, 'sine', 0.16, now);
        break;
      case 'fish_catch':
        this.tone(520, 780, 0.08, 'triangle', 0.22, now);
        this.tone(780, 1040, 0.14, 'triangle', 0.22, now + 0.08);
        this.haptic([16, 24, 18]);
        break;
      case 'smelt':
      case 'forge':
        this.tone(440, 220, 0.12, 'square', 0.16, now);
        this.tone(660, 440, 0.1, 'triangle', 0.14, now + 0.06);
        this.haptic(18);
        break;
      case 'sew':
      case 'hoe':
        this.tone(240, 340, 0.08, 'triangle', 0.14, now);
        break;
      case 'waystone':
        this.tone(330, 660, 0.16, 'sine', 0.2, now);
        this.tone(660, 990, 0.22, 'sine', 0.18, now + 0.12);
        this.haptic([15, 25, 30]);
        break;
      case 'bottle_fill':
        this.tone(320, 520, 0.09, 'sine', 0.18, now);
        this.tone(520, 820, 0.11, 'sine', 0.2, now + 0.08);
        break;
      case 'jump':
        this.tone(240, 460, 0.1, 'triangle', 0.18, now);
        this.haptic(10);
        break;
      case 'jump_blocked':
        this.tone(160, 110, 0.12, 'sawtooth', 0.14, now);
        this.haptic(18);
        break;
      case 'land_grass':
        this.tone(130, 75, 0.08, 'triangle', 0.14, now);
        break;
      case 'land_stone':
        this.tone(360, 180, 0.075, 'triangle', 0.16, now);
        break;
      case 'land_snow':
        this.tone(230, 130, 0.09, 'sine', 0.12, now);
        break;
      case 'land_water':
        this.tone(440, 260, 0.14, 'sine', 0.2, now);
        break;
      case 'footstep':
      case 'footstep_grass':
        this.tone(105, 68, 0.04, 'triangle', 0.06, now);
        break;
      case 'footstep_sand':
        this.tone(160, 110, 0.05, 'sine', 0.05, now);
        break;
      case 'footstep_snow':
        this.tone(260, 175, 0.055, 'triangle', 0.055, now);
        break;
      case 'footstep_mud':
        this.tone(125, 62, 0.06, 'sine', 0.07, now);
        break;
      case 'footstep_wood':
        this.tone(190, 95, 0.045, 'square', 0.045, now);
        break;
      case 'footstep_stone':
        this.tone(310, 190, 0.04, 'triangle', 0.055, now);
        break;
      case 'campfire':
        this.tone(190, 110, 0.18, 'sawtooth', 0.12, now);
        break;
      case 'chest_open':
        this.tone(220, 310, 0.1, 'triangle', 0.16, now);
        break;
      case 'tent_enter':
        this.tone(280, 420, 0.11, 'sine', 0.16, now);
        break;
      case 'sleep':
        this.tone(330, 440, 0.18, 'sine', 0.14, now);
        this.tone(440, 554, 0.26, 'sine', 0.14, now + 0.16);
        break;
      case 'trade':
        this.tone(780, 1046, 0.07, 'triangle', 0.18, now);
        this.tone(1046, 1318, 0.11, 'triangle', 0.18, now + 0.06);
        this.haptic(14);
        break;
      case 'npc_talk':
        this.tone(340, 420, 0.06, 'sine', 0.14, now);
        this.tone(420, 380, 0.06, 'sine', 0.12, now + 0.06);
        break;
      case 'animal_chicken':
      case 'animal_duck':
        this.tone(620, 740, 0.05, 'triangle', 0.14, now);
        this.tone(650, 540, 0.06, 'triangle', 0.12, now + 0.06);
        break;
      case 'animal_cow':
        this.tone(140, 115, 0.28, 'sawtooth', 0.12, now);
        break;
      case 'animal_sheep':
        this.tone(290, 250, 0.18, 'triangle', 0.14, now);
        break;
      case 'animal_pig':
        this.tone(185, 240, 0.09, 'sawtooth', 0.12, now);
        break;
      case 'animal_frog':
        this.tone(210, 340, 0.07, 'triangle', 0.14, now);
        this.tone(230, 370, 0.07, 'triangle', 0.12, now + 0.08);
        break;
      case 'animal_songbird':
      case 'animal_butterfly':
        this.tone(1100, 1650, 0.06, 'sine', 0.1, now);
        this.tone(1320, 1820, 0.06, 'sine', 0.09, now + 0.07);
        break;
      case 'animal_slime':
        this.tone(320, 180, 0.09, 'sine', 0.14, now);
        break;
      case 'animal_deer':
      case 'animal_rabbit':
      case 'animal_fox':
        this.tone(460, 620, 0.07, 'sine', 0.12, now);
        break;
      case 'levelup':
        this.tone(440, 440, 0.1, 'triangle', 0.22, now);
        this.tone(554, 554, 0.1, 'triangle', 0.22, now + 0.09);
        this.tone(659, 659, 0.1, 'triangle', 0.22, now + 0.18);
        this.tone(880, 880, 0.22, 'triangle', 0.24, now + 0.27);
        this.haptic([20, 40, 30]);
        break;
      case 'damage':
        this.tone(140, 70, 0.2, 'sawtooth', 0.26, now);
        this.haptic(40);
        break;
      case 'ui':
      default:
        this.tone(480, 560, 0.045, 'sine', 0.12, now);
        break;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private haptic(pattern: number | number[]): void {
    if (!this.settings.haptics || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported platforms
      }
    }
  }

  destroy(): void {
    try {
      this.ambientSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
