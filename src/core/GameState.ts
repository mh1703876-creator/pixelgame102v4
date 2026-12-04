import { INITIAL_WORLD_TIME } from '../config/constants';
import { GamePhase, GameSettings, PlayerState, SeasonKind, WeatherData } from './Types';
import { createInitialPlayerState } from '../entities/Player';
import { createDefaultSettings } from '../storage/SaveMigration';

export class GameState {
  public phase: GamePhase = 'TITLE';
  public seed: number;
  public worldTime = INITIAL_WORLD_TIME;
  public dayCount = 1;
  public season: SeasonKind = 'SPRING';
  public player: PlayerState;
  public weather: WeatherData;
  public settings: GameSettings;

  constructor(seed = 202607) {
    this.seed = seed;
    this.player = createInitialPlayerState();
    this.settings = createDefaultSettings();
    this.weather = {
      state: 'CLEAR',
      precipitation: 'NONE',
      intensity: 0,
      targetIntensity: 0,
      transitionTimer: 0,
      nextTransitionDuration: 95,
      windX: 0.25,
      windY: 0.5,
      lightningFlash: 0,
    };
  }

  reset(newSeed: number): void {
    this.seed = newSeed;
    this.worldTime = INITIAL_WORLD_TIME;
    this.dayCount = 1;
    this.season = 'SPRING';
    this.player = createInitialPlayerState();
    this.weather = {
      state: 'CLEAR',
      precipitation: 'NONE',
      intensity: 0,
      targetIntensity: 0,
      transitionTimer: 0,
      nextTransitionDuration: 95,
      windX: 0.25,
      windY: 0.5,
      lightningFlash: 0,
    };
  }
}
