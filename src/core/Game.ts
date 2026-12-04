import {
  AUTOSAVE_INTERVAL_SECONDS,
  DROPPED_ITEM_POOL_SIZE,
  PARTICLE_POOL_SIZE,
  SAVE_VERSION,
  SEASON_LENGTH_DAYS,
} from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { RECIPES } from '../config/recipes';
import { AudioManager } from '../audio/AudioManager';
import { createEmptyDroppedItem } from '../entities/DroppedItem';
import { createEmptyParticle } from '../entities/Particle';
import { DEFAULT_APPEARANCE } from '../entities/Player';
import { Camera } from '../render/Camera';
import { Renderer } from '../render/Renderer';
import { SaveManager } from '../storage/SaveManager';
import { BuildingSystem } from '../systems/BuildingSystem';
import { CampfireSystem } from '../systems/CampfireSystem';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CraftingSystem } from '../systems/CraftingSystem';
import { FootprintSystem } from '../systems/FootprintSystem';
import { GatheringSystem } from '../systems/GatheringSystem';
import { InteractionSystem } from '../systems/InteractionSystem';
import { InteriorSystem } from '../systems/InteriorSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { PlayerController } from '../systems/PlayerController';
import { createInitialProgression, ProgressionSystem } from '../systems/ProgressionSystem';
import { QuestSystem } from '../systems/QuestSystem';
import { TutorialSystem } from '../systems/TutorialSystem';
import { VillagerSystem } from '../systems/VillagerSystem';
import { WildlifeSystem } from '../systems/WildlifeSystem';
import { SurvivalSystem } from '../systems/SurvivalSystem';
import { InputManager } from '../input/InputManager';
import { CampfireUI } from '../ui/CampfireUI';
import { CharacterCreatorUI } from '../ui/CharacterCreatorUI';
import { CraftingUI } from '../ui/CraftingUI';
import { DebugOverlay } from '../ui/DebugOverlay';
import { HUD, PinnedRecipeHudInfo } from '../ui/HUD';
import { InventoryUI } from '../ui/InventoryUI';
import { MapUI } from '../ui/MapUI';
import { NotificationUI } from '../ui/NotificationUI';
import { PauseMenu } from '../ui/PauseMenu';
import { PWAInstallManager } from '../ui/PWAInstall';
import { QuestUI } from '../ui/QuestUI';
import { SettingsUI } from '../ui/SettingsUI';
import { TradeUI } from '../ui/TradeUI';
import { TutorialUI } from '../ui/TutorialUI';
import { UIManager } from '../ui/UIManager';
import { detectDeviceCapabilities } from '../utils/DeviceCapabilities';
import { EnvironmentSim } from '../world/EnvironmentSim';
import { WorldManager } from '../world/WorldManager';
import { WorldQueries } from '../world/WorldQueries';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { GameState } from './GameState';
import { ObjectPool } from './ObjectPool';
import {
  CharacterAppearance,
  CraftingStationKind,
  DroppedItem,
  GameSaveData,
  Particle,
  SeasonKind,
  TileId,
  WeatherState,
  WorldGenPreset,
} from './Types';

export class Game {
  public readonly events = new EventBus();
  public readonly state = new GameState();
  public readonly profile = detectDeviceCapabilities();

  public readonly world: WorldManager;
  public readonly queries: WorldQueries;
  public readonly envSim: EnvironmentSim;

  public readonly dropPool = new ObjectPool<DroppedItem>(DROPPED_ITEM_POOL_SIZE, createEmptyDroppedItem);
  public readonly particlePool: ObjectPool<Particle>;

  public readonly inventorySystem: InventorySystem;
  public readonly collisionSystem: CollisionSystem;
  public readonly gatheringSystem: GatheringSystem;
  public readonly campfireSystem: CampfireSystem;
  public readonly interiorSystem: InteriorSystem;
  public readonly footprintSystem: FootprintSystem;
  public readonly survivalSystem: SurvivalSystem;
  public readonly craftingSystem: CraftingSystem;
  public readonly buildingSystem: BuildingSystem;
  public readonly progressionSystem: ProgressionSystem;
  public readonly questSystem: QuestSystem;
  public readonly tutorialSystem: TutorialSystem;
  public readonly wildlifeSystem: WildlifeSystem;
  public readonly villagerSystem: VillagerSystem;
  public readonly interactionSystem: InteractionSystem;
  public readonly playerController: PlayerController;

  public readonly camera: Camera;
  public readonly renderer: Renderer;
  public readonly input = new InputManager();
  public readonly audio: AudioManager;
  public readonly saveManager = new SaveManager();
  public readonly pwa = new PWAInstallManager();

  public readonly ui: UIManager;
  public readonly hud: HUD;
  public readonly inventoryUI: InventoryUI;
  public readonly craftingUI: CraftingUI;
  public readonly campfireUI: CampfireUI;
  public readonly tradeUI: TradeUI;
  public readonly questUI: QuestUI;
  public readonly mapUI: MapUI;
  public readonly pauseMenu: PauseMenu;
  public readonly settingsUI: SettingsUI;
  public readonly characterCreator = new CharacterCreatorUI();
  public readonly notifications: NotificationUI;
  public readonly tutorialUI: TutorialUI;
  public readonly debugOverlay: DebugOverlay;

  private loop: GameLoop;
  private autosaveTimer = 0;
  private titleOrbitAngle = 0;
  private startPosRef = { wx: 0.5, wy: 0.5 };
  private titleAppearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };

  constructor(appRoot: HTMLElement) {
    const pCount = Math.max(40, Math.floor(PARTICLE_POOL_SIZE * this.profile.particleMultiplier));
    this.particlePool = new ObjectPool<Particle>(pCount, createEmptyParticle);

    this.world = new WorldManager(this.state.seed, this.events);
    this.queries = new WorldQueries(this.world);
    this.envSim = new EnvironmentSim(this.world, this.events);
    this.audio = new AudioManager(this.state.settings);
    this.camera = new Camera(this.profile.isTouchDevice || window.innerWidth < 768);

    this.inventorySystem = new InventorySystem(this.events);
    this.collisionSystem = new CollisionSystem(this.queries);
    this.gatheringSystem = new GatheringSystem(
      this.world,
      this.inventorySystem,
      this.dropPool,
      this.particlePool,
      this.events,
      () => this.camera.shake(2.6, 0.12)
    );
    this.campfireSystem = new CampfireSystem(
      this.world,
      this.inventorySystem,
      this.gatheringSystem,
      this.events
    );
    this.interiorSystem = new InteriorSystem(this.world, this.events);
    this.footprintSystem = new FootprintSystem();
    this.survivalSystem = new SurvivalSystem(
      this.world,
      this.inventorySystem,
      this.gatheringSystem,
      this.events
    );
    this.craftingSystem = new CraftingSystem(this.world, this.inventorySystem, this.events);
    this.buildingSystem = new BuildingSystem(
      this.world,
      this.inventorySystem,
      this.gatheringSystem,
      this.events
    );
    this.progressionSystem = new ProgressionSystem(createInitialProgression(), this.events);
    this.questSystem = new QuestSystem(this.events, this.progressionSystem);
    this.tutorialSystem = new TutorialSystem();
    this.wildlifeSystem = new WildlifeSystem(
      this.world,
      this.queries,
      this.inventorySystem,
      this.gatheringSystem,
      this.events
    );
    this.villagerSystem = new VillagerSystem(
      this.world,
      this.inventorySystem,
      this.progressionSystem,
      this.events
    );
    this.interactionSystem = new InteractionSystem(
      this.world,
      this.queries,
      this.inventorySystem,
      this.gatheringSystem,
      this.buildingSystem,
      this.campfireSystem,
      this.interiorSystem,
      this.wildlifeSystem,
      this.events
    );
    this.playerController = new PlayerController(
      this.collisionSystem,
      this.queries,
      this.world,
      this.footprintSystem,
      (soundKey) => this.audio.play(soundKey),
      (kind, title, subtitle) => this.notifications.push(kind, title, subtitle),
      (player, tile) => {
        const isWater = tile === TileId.SHALLOW_WATER || tile === TileId.DEEP_WATER;
        const count = isWater ? 7 : 5;
        const color = isWater
          ? '#c6f4ff'
          : tile === TileId.SNOW || tile === TileId.ICE
            ? '#eef6ff'
            : '#c9b38c';
        this.gatheringSystem.spawnParticles(player.wx, player.wy, isWater ? 'water' : 'chip', color, count);
      }
    );

    this.ui = new UIManager(appRoot, this.pwa, this.events, {
      onNewGame: (seed, preset) => void this.startNewGame(seed, preset),
      onContinue: () => void this.continueGame(),
      onCustomizeTitle: () => {
        this.characterCreator.open(
          this.titleAppearance,
          this.state.player.equipment,
          this.renderer.atlas,
          (appearance) => {
            this.titleAppearance = { ...appearance };
            this.state.player.appearance = { ...appearance };
            this.notifications.push('info', 'Explorer Style Saved', appearance.presetName ?? 'Custom Look');
          }
        );
      },
      onManageSaves: () => this.openSaveSlotsPanel(false),
      onOpenSettings: () => this.settingsUI.open(this.state.settings),
    });

    const canvas = this.ui.getCanvas();
    this.renderer = new Renderer(canvas, this.profile);

    this.notifications = new NotificationUI(this.ui.root);
    this.tutorialUI = new TutorialUI(this.ui.root, this.tutorialSystem, () => {
      void this.saveCurrentGame(false);
    });

    this.hud = new HUD(this.ui.root, this.renderer.atlas, {
      onSelectHotbar: (idx) => {
        this.inventorySystem.selectHotbar(this.state.player, idx);
        this.audio.play('ui');
      },
      onUseHotbarSlot: (idx) => {
        if (this.interiorSystem.isInside) {
          const res = this.inventorySystem.useSlotItem(this.state.player, idx);
          if (res.used && res.message) this.notifications.push('info', res.message);
          return;
        }
        const slot = this.state.player.inventory.slots[idx];
        if (slot?.itemId && this.buildingSystem.isBuildableItem(slot.itemId)) {
          this.buildingSystem.enterBuildMode(this.state.player, slot.itemId);
        } else {
          const res = this.inventorySystem.useSlotItem(this.state.player, idx);
          if (res.used) {
            this.tutorialSystem.advanceIfStep('survival_needs', 1);
            if (res.message) this.notifications.push('info', res.message);
          }
        }
      },
      onOpenPanel: (panel) => this.openPanel(panel),
      onToggleZoom: () => {
        const order: ('normal' | 'wide' | 'close')[] = ['normal', 'wide', 'close'];
        const cur = this.state.settings.cameraZoomPreset ?? 'normal';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        this.state.settings.cameraZoomPreset = next;
        this.camera.setZoomPreset(next);
        void this.saveManager.saveSettings(this.state.settings);
        this.notifications.push('info', `Camera View: ${next[0].toUpperCase() + next.slice(1)}`);
      },
      onActionTap: () => {
        this.audio.unlock();
        this.performAction();
      },
      onSecondaryTap: () => {
        this.audio.unlock();
        this.performSecondaryAction();
      },
      onBuildToggle: () => {
        this.audio.unlock();
        if (this.interiorSystem.isInside) {
          this.notifications.push('info', 'Exit shelter before placing structures');
          return;
        }
        this.buildingSystem.toggleBuildMode(this.state.player);
      },
      onJumpTap: () => {
        this.audio.unlock();
        this.input.touch.triggerJump();
      },
    });

    this.inventoryUI = new InventoryUI(
      this.ui.root,
      this.renderer.atlas,
      this.inventorySystem,
      this.buildingSystem,
      (itemId, count, meta) => {
        const p = this.state.player;
        const drop = this.gatheringSystem.spawnDrop(itemId, count, p.wx, p.wy, 1);
        drop.blockedPickupTimer = 1.6;
        if (meta?.durability !== undefined) drop.durability = meta.durability;
        if (meta?.charges !== undefined) drop.charges = meta.charges;
        this.audio.play('pickup');
      },
      () => this.onModalClosed(),
      () => this.syncHudNow()
    );

    this.craftingUI = new CraftingUI(
      this.ui.root,
      this.renderer.atlas,
      this.craftingSystem,
      this.inventorySystem,
      () => this.onModalClosed(),
      () => this.syncHudNow(),
      () => this.syncHudNow()
    );

    this.campfireUI = new CampfireUI(
      this.ui.root,
      this.renderer.atlas,
      this.campfireSystem,
      this.inventorySystem,
      () => this.onModalClosed(),
      () => this.syncHudNow()
    );

    this.tradeUI = new TradeUI(
      this.ui.root,
      this.renderer.atlas,
      this.villagerSystem,
      this.inventorySystem,
      () => this.onModalClosed(),
      () => this.syncHudNow()
    );

    this.questUI = new QuestUI(this.ui.root, () => this.onModalClosed());
    this.mapUI = new MapUI(this.ui.root, () => this.onModalClosed());

    this.settingsUI = new SettingsUI(this.ui.root, this.pwa, {
      onChange: (settings) => {
        this.state.settings = settings;
        this.audio.updateSettings(settings);
        this.input.touch.sensitivity = settings.joystickSensitivity;
        this.camera.setZoomPreset(settings.cameraZoomPreset ?? 'normal');
        this.ui.applySettings(settings);
        this.renderer.applySeasonAndDensity(this.state.season, settings.pixelDensity ?? 'ultra', this.world);
        void this.saveManager.saveSettings(settings);
      },
      onReplayTutorial: () => {
        this.tutorialSystem.restart();
        this.tutorialUI.render(this.state.phase === 'PLAYING');
      },
      onClose: () => this.onModalClosed(),
    });

    this.pauseMenu = new PauseMenu(this.ui.root, {
      onResume: () => this.resumeFromPause(),
      onInventory: () => {
        this.pauseMenu.close();
        this.openPanel('inventory');
      },
      onWardrobe: () => {
        this.pauseMenu.close();
        this.openPanel('wardrobe');
      },
      onQuests: () => {
        this.pauseMenu.close();
        this.openPanel('quests');
      },
      onMap: () => {
        this.pauseMenu.close();
        this.openPanel('map');
      },
      onSettings: () => {
        this.pauseMenu.close();
        this.openPanel('settings');
      },
      onManageSaves: () => {
        this.pauseMenu.close();
        this.openSaveSlotsPanel(true);
      },
      onSave: () => {
        void this.saveCurrentGame(true);
      },
      onMainMenu: () => {
        void this.returnToTitle();
      },
    });

    this.debugOverlay = new DebugOverlay(this.ui.root, {
      onAdvanceTime: () => {
        this.state.worldTime = (this.state.worldTime + 0.125) % 1;
      },
      onCycleWeather: () => {
        const order: WeatherState[] = [
          'CLEAR',
          'CLOUDY',
          'LIGHT_RAIN',
          'HEAVY_RAIN',
          'STORM',
          'SNOWFALL',
          'SNOWSTORM',
          'FOG',
        ];
        const idx = (order.indexOf(this.state.weather.state) + 1) % order.length;
        const next = order[idx];
        this.state.weather.state = next;
        this.state.weather.precipitation =
          next === 'LIGHT_RAIN' || next === 'HEAVY_RAIN' || next === 'STORM'
            ? 'RAIN'
            : next === 'SNOWFALL' || next === 'SNOWSTORM'
              ? 'SNOW'
              : 'NONE';
        this.state.weather.targetIntensity =
          next === 'CLEAR'
            ? 0
            : next === 'CLOUDY' || next === 'FOG'
              ? 0.35
              : next === 'LIGHT_RAIN' || next === 'SNOWFALL'
                ? 0.65
                : next === 'HEAVY_RAIN'
                  ? 0.85
                  : 1.0;
        this.state.weather.intensity = this.state.weather.targetIntensity;
        this.events.emit('weather:changed', { state: next });
      },
      onGrantSupplies: () => {
        const inv = this.state.player.inventory;
        this.inventorySystem.addItem(inv, 'wood_log', 12);
        this.inventorySystem.addItem(inv, 'stone', 12);
        this.inventorySystem.addItem(inv, 'fiber', 10);
        this.inventorySystem.addItem(inv, 'copper_ingot', 6);
        this.inventorySystem.addItem(inv, 'iron_ingot', 4);
        this.inventorySystem.addItem(inv, 'berry', 6);
        this.inventorySystem.addItem(inv, 'raw_meat', 3);
        this.inventorySystem.addItem(inv, 'empty_bottle', 2);
        this.inventorySystem.addItem(inv, 'cottage_kit', 1);
        this.state.player.coins += 75;
      },
      onWarpBiome: (targetBiome) => {
        for (let r = 20; r <= 320; r += 8) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const tx = Math.round(Math.cos(ang) * r);
            const ty = Math.round(Math.sin(ang) * r);
            if (this.queries.getBiomeAt(tx, ty) === targetBiome && this.queries.isTileWalkable(tx, ty)) {
              if (this.interiorSystem.isInside) this.interiorSystem.exitInterior(this.state.player);
              this.state.player.wx = tx + 0.5;
              this.state.player.wy = ty + 0.5;
              this.state.player.wz = this.queries.getHeightAt(tx, ty);
              this.world.updateStreaming(this.state.player.wx, this.state.player.wy, 16);
              this.camera.snapTo(this.state.player.wx, this.state.player.wy, this.state.player.wz);
              return;
            }
          }
        }
      },
      onWarpVillage: () => {
        if (this.world.villages.size === 0) {
          this.world.getOrGenerateChunkSync(3, 2);
        }
        let targetV = Array.from(this.world.villages.values())[0];
        if (!targetV) return;
        for (const v of this.world.villages.values()) {
          if (
            Math.hypot(v.centerWx - this.state.player.wx, v.centerWy - this.state.player.wy) <
            Math.hypot(targetV.centerWx - this.state.player.wx, targetV.centerWy - this.state.player.wy)
          ) {
            targetV = v;
          }
        }
        if (this.interiorSystem.isInside) this.interiorSystem.exitInterior(this.state.player);
        this.state.player.wx = targetV.centerWx + 0.5;
        this.state.player.wy = targetV.centerWy + 2.5;
        this.state.player.wz = this.queries.getHeightAt(targetV.centerWx, targetV.centerWy + 2);
        this.world.updateStreaming(this.state.player.wx, this.state.player.wy, 16);
        this.camera.snapTo(this.state.player.wx, this.state.player.wy, this.state.player.wz);
      },
      onRegenSeed: () => {
        void this.startNewGame(Math.floor(Math.random() * 899999) + 100000);
      },
    });

    this.input.touch.attach(
      this.hud.joyZone,
      this.hud.joyRing,
      this.hud.joyKnob,
      this.hud.actionBtn,
      this.hud.secondaryBtn,
      this.hud.sprintBtn,
      this.hud.buildBtn,
      this.hud.jumpBtn
    );

    this.input.attachCanvas(
      canvas,
      () => this.camera.state,
      () => this.renderer.getViewportSize(),
      (delta) => this.camera.adjustZoom(delta),
      () => this.audio.unlock()
    );

    this.wireEvents();
    this.loop = new GameLoop(
      (dt) => this.fixedUpdate(dt),
      () => this.renderFrame()
    );
  }

  async init(): Promise<void> {
    await this.saveManager.initActiveSlot();
    this.state.settings = await this.saveManager.loadSettings();
    this.audio.updateSettings(this.state.settings);
    this.input.touch.sensitivity = this.state.settings.joystickSensitivity;
    this.camera.setZoomPreset(this.state.settings.cameraZoomPreset ?? 'normal');
    this.ui.applySettings(this.state.settings);
    this.renderer.applySeasonAndDensity(
      this.state.season,
      this.state.settings.pixelDensity ?? 'ultra',
      this.world
    );

    const hasSave = await this.saveManager.hasSavedGame();
    this.world.ensureSpawnRegionLoaded();
    this.camera.snapTo(0.5, 0.5, 1);
    this.ui.setTitleVisible(true, hasSave);
    this.hud.setVisible(false);
    this.updateResponsiveControls();

    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.updateResponsiveControls();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.state.phase === 'TITLE') {
        if (this.characterCreator.isOpen) this.characterCreator.close();
        if (this.ui.overlayModal.isOpen) this.ui.overlayModal.close();
        if (this.settingsUI.isOpen) this.settingsUI.close();
        return;
      }

      if (this.state.phase !== 'PLAYING' && this.state.phase !== 'PAUSED') return;
      if (e.code === 'Escape') {
        if (this.buildingSystem.preview.active) {
          this.buildingSystem.exitBuildMode();
        } else if (
          this.ui.isAnyModalOpen(
            this.inventoryUI,
            this.craftingUI,
            this.campfireUI,
            this.tradeUI,
            this.questUI,
            this.mapUI,
            this.pauseMenu,
            this.settingsUI,
            this.characterCreator,
            this.ui.overlayModal
          )
        ) {
          this.closeAllModals();
          this.resumeFromPause();
        } else {
          this.openPanel('pause');
        }
      } else if (!this.ui.overlayModal.isOpen && !this.characterCreator.isOpen) {
        if (e.code === 'KeyI' || e.code === 'Tab') {
          e.preventDefault();
          if (this.inventoryUI.isOpen) {
            this.inventoryUI.close();
          } else {
            this.openPanel('inventory');
          }
        } else if (e.code === 'KeyC') {
          if (this.craftingUI.isOpen) {
            this.craftingUI.close();
          } else {
            this.openPanel('crafting');
          }
        } else if (e.code === 'KeyM') {
          if (this.mapUI.isOpen) {
            this.mapUI.close();
          } else {
            this.openPanel('map');
          }
        } else if (e.code === 'KeyJ') {
          if (this.questUI.isOpen) {
            this.questUI.close();
          } else {
            this.openPanel('quests');
          }
        }
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.input.touch.reset();
        if (this.state.phase === 'PLAYING') {
          void this.saveCurrentGame(false);
        }
      } else {
        this.loop.resetDelta();
      }
    });

    this.loop.start();
  }

  private updateResponsiveControls(): void {
    const showTouch = this.profile.isTouchDevice || window.innerWidth <= 960;
    this.hud.setTouchControlsVisible(showTouch);
  }

  private getPinnedHudInfo(): PinnedRecipeHudInfo | null {
    const pinnedId = this.craftingUI.pinnedRecipeId;
    if (!pinnedId) return null;
    const recipe = RECIPES.find((r) => r.id === pinnedId);
    if (!recipe) return null;
    const check = this.craftingSystem.checkRecipe(this.state.player, recipe);
    const outName = ITEM_DEFINITIONS[recipe.outputItem].name;
    const progressText = recipe.ingredients
      .map((ing) => {
        const miss = check.missingIngredients.find((m) => m.itemId === ing.itemId);
        const have = miss ? miss.have : ing.count;
        return `${ITEM_DEFINITIONS[ing.itemId].name} ${have}/${ing.count}`;
      })
      .join(' · ');
    return {
      title: `Pinned: ${outName}`,
      progressText: check.canCraft ? 'Ready to Craft!' : progressText,
      ready: check.canCraft,
    };
  }

  private syncSeasonFromDay(): SeasonKind {
    const seasons: SeasonKind[] = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
    const idx = Math.floor(Math.max(0, this.state.dayCount - 1) / SEASON_LENGTH_DAYS) % seasons.length;
    this.state.season = seasons[idx];
    this.renderer?.applySeasonAndDensity(
      this.state.season,
      this.state.settings.pixelDensity ?? 'ultra',
      this.world
    );
    return this.state.season;
  }

  private syncHudNow(): void {
    const season = this.syncSeasonFromDay();
    const interiorKind = this.interiorSystem.active?.kind;
    this.hud.update(
      this.state.player,
      this.state.worldTime,
      this.state.dayCount,
      this.state.weather,
      this.world,
      this.buildingSystem.preview.active,
      this.interiorSystem.isInside,
      this.getPinnedHudInfo(),
      season
    );
    if (interiorKind === 'cottage') {
      // keep HUD crisp; compass already updates cleanly
    }
  }

  private closeAllModals(): void {
    this.ui.closeAllModals(
      this.inventoryUI,
      this.craftingUI,
      this.campfireUI,
      this.tradeUI,
      this.questUI,
      this.mapUI,
      this.pauseMenu,
      this.settingsUI,
      this.characterCreator,
      this.ui.overlayModal
    );
  }

  private openSaveSlotsPanel(canSaveCurrent: boolean): void {
    if (canSaveCurrent) {
      this.state.phase = 'PAUSED';
      this.loop.setPaused(true);
      this.input.touch.reset();
    }
    this.ui.openSaveSlotsModal(
      () => this.saveManager.listSaveSlots(),
      this.saveManager.activeSlotIndex,
      {
        canSaveCurrent,
        onSelectLoad: async (idx) => {
          await this.saveManager.setActiveSlot(idx);
          await this.continueGame();
        },
        onSaveToSlot: async (idx) => {
          await this.saveCurrentGameToSlot(idx, true);
        },
        onDeleteSlot: async (idx) => {
          await this.saveManager.deleteSlot(idx);
          const hasAny = await this.saveManager.hasSavedGame();
          if (this.state.phase === 'TITLE') {
            this.ui.setTitleVisible(true, hasAny);
          }
        },
        onExportJson: (idx) => this.saveManager.exportSlotJson(idx),
        onImportJson: async (idx, rawJson) => {
          const res = await this.saveManager.importSlotJson(idx, rawJson);
          if (res.ok && this.state.phase === 'TITLE') {
            this.ui.setTitleVisible(true, true);
          }
          return res;
        },
      },
      () => {
        if (this.state.phase === 'PAUSED') {
          this.resumeFromPause();
        }
      }
    );
  }

  private wireEvents(): void {
    this.events.on('audio:play', ({ sound }) => {
      this.audio.play(sound);
    });

    this.events.on('ui:notify', ({ kind, title, subtitle }) => {
      this.notifications.push(kind, title, subtitle);
    });

    this.events.on('ui:openPanel', ({ panel, chestUid, campfireUid, villagerUid, station, structureUid }) => {
      if (!panel) {
        this.closeAllModals();
        return;
      }

      if ((panel === 'chest' || panel === 'tent_chest') && chestUid) {
        this.closeAllModals();
        const chest = this.world.structures.get(chestUid) ?? null;
        this.state.phase = 'PAUSED';
        this.loop.setPaused(true);
        this.input.touch.reset();
        this.inventoryUI.open(this.state.player, chest);
      } else if (panel === 'campfire' && campfireUid) {
        const cf = this.world.structures.get(campfireUid);
        if (cf) {
          this.closeAllModals();
          this.state.phase = 'PAUSED';
          this.loop.setPaused(true);
          this.input.touch.reset();
          this.campfireUI.open(this.state.player, cf);
        }
      } else if (panel === 'trade' && villagerUid) {
        const npc = this.world.villagers.find((v) => v.uid === villagerUid);
        if (npc) {
          this.closeAllModals();
          this.state.phase = 'PAUSED';
          this.loop.setPaused(true);
          this.input.touch.reset();
          this.tradeUI.open(this.state.player, npc, this.state.worldTime, this.state.weather);
        }
      } else if (panel === 'signpost' && structureUid) {
        const sign = this.world.structures.get(structureUid);
        if (sign) {
          this.closeAllModals();
          this.state.phase = 'PAUSED';
          this.loop.setPaused(true);
          this.input.touch.reset();
          this.ui.openSignpostModal(
            sign.signText ?? '',
            (text) => {
              sign.signText = text;
              this.notifications.push('info', 'Signpost Updated', `"${text}"`);
            },
            () => this.onModalClosed()
          );
        }
      } else if (panel === 'waystone' && structureUid) {
        const waystones = Array.from(this.world.structures.values())
          .filter((s) => s.kind === 'waystone')
          .map((s, idx) => ({
            uid: s.uid,
            label: s.signText || `Waystone #${idx + 1}`,
            wx: s.wx,
            wy: s.wy,
            biome: this.queries.getBiomeAt(s.wx, s.wy),
          }));
        this.closeAllModals();
        this.state.phase = 'PAUSED';
        this.loop.setPaused(true);
        this.input.touch.reset();
        this.ui.openWaystoneModal(
          structureUid,
          waystones,
          (wx, wy) => {
            if (this.interiorSystem.isInside) this.interiorSystem.exitInterior(this.state.player);
            this.state.player.wx = wx + 0.5;
            this.state.player.wy = wy + 1.2;
            this.state.player.wz = this.queries.getHeightAt(Math.floor(wx), Math.floor(wy + 1));
            this.world.updateStreaming(this.state.player.wx, this.state.player.wy, 16);
            this.camera.snapTo(this.state.player.wx, this.state.player.wy, this.state.player.wz);
            this.audio.play('beacon');
            this.notifications.push('discovery', 'Waystone Attuned', 'Fast-traveled across the frontier');
          },
          () => this.onModalClosed()
        );
      } else if (panel === 'crafting') {
        this.openPanel('crafting', station);
      } else if (
        panel === 'inventory' ||
        panel === 'quests' ||
        panel === 'map' ||
        panel === 'pause' ||
        panel === 'settings' ||
        panel === 'wardrobe'
      ) {
        this.openPanel(panel);
      }
    });

    this.events.on('resource:hit', ({ kind }) => {
      if (
        kind.includes('tree') ||
        kind === 'hollow_log' ||
        kind === 'snow_spruce'
      ) {
        this.tutorialSystem.advanceIfStep('gather_wood', 1);
      } else if (
        kind === 'boulder' ||
        kind.includes('vein') ||
        kind === 'desert_rock' ||
        kind === 'frozen_boulder' ||
        kind === 'tall_grass' ||
        kind === 'ferns'
      ) {
        this.tutorialSystem.advanceIfStep('gather_stone', 1);
      }
    });

    this.events.on('item:picked', ({ itemId, count }) => {
      this.progressionSystem.recordGather(this.state.player, itemId);
      this.questSystem.onItemGathered(this.state.player, itemId, count);
    });

    this.events.on('item:crafted', ({ itemId, count, station, category }) => {
      this.progressionSystem.recordCraft(this.state.player, category, station);
      this.questSystem.onItemCrafted(this.state.player, itemId, count, category);
      if (itemId === 'stone_axe' || itemId === 'stone_pickaxe') {
        this.tutorialSystem.advanceIfStep('craft_tool', 1);
      }
    });

    this.events.on('fish:caught', () => {
      this.progressionSystem.recordFish(this.state.player);
      this.questSystem.onFishCaught(this.state.player);
    });

    this.events.on('crop:harvested', () => {
      this.progressionSystem.recordCrop(this.state.player);
    });

    this.events.on('item:used', () => {
      this.tutorialSystem.advanceIfStep('survival_needs', 1);
    });

    this.events.on('structure:placed', ({ kind }) => {
      this.progressionSystem.recordBuild();
      this.questSystem.onStructurePlaced(this.state.player, kind);
      if (kind === 'campfire') {
        this.tutorialSystem.advanceIfStep('build_campfire', 1);
      }
    });

    this.events.on('beacon:activated', ({ uid }) => {
      this.progressionSystem.recordBeaconActivated(this.state.player, uid);
      this.questSystem.onBeaconActivated(this.state.player);
    });

    this.events.on('biome:discovered', ({ biome }) => {
      this.questSystem.onBiomeDiscovered(
        this.state.player,
        this.progressionSystem.state.discoveredBiomes.length,
        biome
      );
    });

    this.events.on('landmark:discovered', () => {
      this.questSystem.onLandmarkDiscovered(this.state.player);
    });

    this.events.on('village:discovered', () => {
      this.questSystem.onVillageDiscovered(this.state.player);
    });

    this.events.on('trade:completed', () => {
      this.questSystem.onTradeCompleted(this.state.player);
    });

    this.events.on('night:survived', () => {
      this.progressionSystem.recordNightSurvived(this.state.player);
      this.questSystem.onNightSurvived(this.state.player);
    });

    this.events.on('player:died', () => {
      if (this.interiorSystem.isInside) {
        this.interiorSystem.exitInterior(this.state.player);
      }
      void this.saveCurrentGame(false);
    });

    this.events.on('player:respawned', ({ wx, wy }) => {
      const wz = this.queries.getHeightAt(Math.floor(wx), Math.floor(wy));
      this.state.player.wz = wz;
      this.camera.snapTo(wx, wy, wz);
    });
  }

  async startNewGame(customSeed?: number, preset?: WorldGenPreset): Promise<void> {
    this.audio.unlock();
    const seed = customSeed ?? Math.floor(Math.random() * 899999) + 100000;
    const worldPreset = preset ?? this.state.settings.worldPreset ?? 'classic';
    this.state.reset(seed);
    this.state.settings.worldPreset = worldPreset;
    void this.saveManager.saveSettings(this.state.settings);
    this.state.player.appearance = { ...this.titleAppearance };
    this.world.reset(seed, worldPreset);
    this.dropPool.releaseAll();
    this.particlePool.releaseAll();
    this.footprintSystem.clear();
    this.wildlifeSystem.reset();
    this.interiorSystem.active = null;
    this.renderer.chunkCache.clear();
    this.renderer.applySeasonAndDensity(
      this.state.season,
      this.state.settings.pixelDensity ?? 'ultra',
      this.world
    );
    this.progressionSystem.loadState(createInitialProgression());
    this.questSystem.loadQuests([]);
    this.tutorialSystem.restart();
    this.buildingSystem.exitBuildMode();
    this.world.ensureSpawnRegionLoaded();

    this.state.player.wx = 0.5;
    this.state.player.wy = 0.5;
    this.state.player.wz = this.queries.getHeightAt(0, 0);
    this.startPosRef = { wx: 0.5, wy: 0.5 };
    this.camera.setZoomPreset(this.state.settings.cameraZoomPreset ?? 'normal');
    this.camera.snapTo(this.state.player.wx, this.state.player.wy, this.state.player.wz);

    this.ui.setTitleVisible(false, true);
    this.hud.setVisible(true);
    this.state.phase = 'PLAYING';
    this.loop.setPaused(false);
    this.tutorialUI.render(true);
    this.notifications.push('discovery', 'Welcome to Pixel Frontier', `Seed #${seed} · ${worldPreset[0].toUpperCase() + worldPreset.slice(1)} · Slot ${this.saveManager.activeSlotIndex + 1}`);
    void this.saveCurrentGame(false);
  }

  async continueGame(): Promise<void> {
    this.audio.unlock();
    const { data, recoveredFromBackup } = await this.saveManager.loadGame();
    if (!data) {
      await this.startNewGame();
      return;
    }

    this.state.seed = data.seed;
    this.state.worldTime = data.worldTime;
    this.state.dayCount = data.dayCount;
    this.state.season = data.season ?? 'SPRING';
    this.state.weather = data.weather;
    this.state.player = data.player;
    this.titleAppearance = { ...data.player.appearance };
    this.state.settings = data.settings;

    const worldPreset = data.settings?.worldPreset ?? 'classic';
    this.world.importSavedState(
      data.seed,
      data.modifiedChunks,
      data.structures,
      data.villages ?? [],
      data.villagers ?? [],
      worldPreset
    );
    this.dropPool.releaseAll();
    this.particlePool.releaseAll();
    this.footprintSystem.clear();
    this.wildlifeSystem.reset(data.wildlife ?? []);
    this.interiorSystem.active = data.activeInterior ?? null;
    this.renderer.chunkCache.clear();
    this.renderer.applySeasonAndDensity(
      this.state.season,
      this.state.settings.pixelDensity ?? 'ultra',
      this.world
    );
    this.world.updateStreaming(this.state.player.wx, this.state.player.wy, 25);

    this.progressionSystem.loadState(data.progression);
    this.questSystem.loadQuests(data.quests);
    this.tutorialSystem.loadState(data.tutorial);
    this.inventorySystem.syncBackpackCapacity(this.state.player);
    this.inventorySystem.syncEquippedTool(this.state.player);
    this.buildingSystem.exitBuildMode();

    this.startPosRef = { wx: this.state.player.wx, wy: this.state.player.wy };
    this.camera.setZoomPreset(this.state.settings.cameraZoomPreset ?? 'normal');
    this.camera.snapTo(this.state.player.wx, this.state.player.wy, this.state.player.wz);
    this.ui.applySettings(this.state.settings);
    this.audio.updateSettings(this.state.settings);

    this.ui.setTitleVisible(false, true);
    this.hud.setVisible(true);
    this.state.phase = 'PLAYING';
    this.loop.setPaused(false);
    this.tutorialUI.render(true);

    if (recoveredFromBackup) {
      this.notifications.push('warning', 'Recovered Backup Save', 'Corrupt save repaired safely');
    } else {
      this.notifications.push('save', 'Adventure Restored', `Slot ${this.saveManager.activeSlotIndex + 1} · Day ${this.state.dayCount}`);
    }
  }

  private openPanel(
    panel: 'inventory' | 'crafting' | 'quests' | 'map' | 'pause' | 'settings' | 'wardrobe',
    station?: CraftingStationKind
  ): void {
    if (this.state.phase === 'TITLE') return;
    this.audio.play('ui');
    this.closeAllModals();
    this.state.phase = 'PAUSED';
    this.loop.setPaused(true);
    this.input.touch.reset();

    switch (panel) {
      case 'inventory':
        this.inventoryUI.open(this.state.player);
        break;
      case 'crafting':
        this.craftingUI.open(this.state.player, station);
        break;
      case 'quests':
        this.questUI.open(this.questSystem.quests, this.state.player, this.progressionSystem.state);
        break;
      case 'map':
        this.mapUI.open(this.state.player, this.world, this.progressionSystem.state, this.state.season);
        break;
      case 'settings':
        this.settingsUI.open(this.state.settings);
        break;
      case 'wardrobe':
        this.characterCreator.open(
          this.state.player.appearance,
          this.state.player.equipment,
          this.renderer.atlas,
          (appearance) => {
            this.state.player.appearance = { ...appearance };
            this.titleAppearance = { ...appearance };
            this.notifications.push('info', 'Look Updated', appearance.presetName ?? 'Custom Explorer');
          },
          () => this.onModalClosed()
        );
        break;
      case 'pause':
        this.pauseMenu.open();
        void this.saveCurrentGame(false);
        break;
    }
  }

  private onModalClosed(): void {
    if (this.state.phase === 'PAUSED') {
      this.resumeFromPause();
    }
  }

  private resumeFromPause(): void {
    this.closeAllModals();
    if (this.state.phase !== 'TITLE') {
      this.state.phase = 'PLAYING';
      this.loop.setPaused(false);
    }
  }

  private async returnToTitle(): Promise<void> {
    await this.saveCurrentGame(false);
    this.closeAllModals();
    this.state.phase = 'TITLE';
    this.loop.setPaused(false);
    this.hud.setVisible(false);
    this.tutorialUI.render(false);
    const hasSave = await this.saveManager.hasSavedGame();
    this.ui.setTitleVisible(true, hasSave);
  }

  private performAction(): void {
    if (this.state.phase !== 'PLAYING') return;
    const bonus = this.progressionSystem.getGatheringBonus(this.state.player);
    const timeRef = { worldTime: this.state.worldTime, dayCount: this.state.dayCount };
    const executed = this.interactionSystem.executePrimaryAction(this.state.player, bonus, timeRef);
    if (executed) {
      this.state.worldTime = timeRef.worldTime;
      this.state.dayCount = timeRef.dayCount;
    }
  }

  private performSecondaryAction(): void {
    if (this.state.phase !== 'PLAYING') return;
    this.interactionSystem.executeSecondaryAction(this.state.player);
  }

  private fixedUpdate(dt: number): void {
    this.notifications.update();

    if (this.state.phase === 'TITLE') {
      this.titleOrbitAngle += dt * 0.28;
      const ox = Math.cos(this.titleOrbitAngle) * 3.5;
      const oy = Math.sin(this.titleOrbitAngle) * 2.5;
      this.camera.follow(0.5 + ox, 0.5 + oy, dt, 1);
      this.renderer.anim.update(dt, this.state.player);
      return;
    }

    if (this.state.phase !== 'PLAYING') return;

    if (this.gatheringSystem.hitStopTimer > 0) {
      this.gatheringSystem.hitStopTimer = Math.max(0, this.gatheringSystem.hitStopTimer - dt);
      return;
    }

    const input = this.input.sample();
    const player = this.state.player;

    if (input.hotbarSelectIndex !== null) {
      this.inventorySystem.selectHotbar(player, input.hotbarSelectIndex);
    }

    if (this.interiorSystem.isInside) {
      this.interiorSystem.update(player, input, dt);
      if (input.actionPressed) {
        this.performAction();
      }
      this.campfireSystem.updateCampfires(dt, this.state.weather);
      this.survivalSystem.update(player, this.state.worldTime, this.state.weather, dt, true);
      this.envSim.update(dt, this.state, this.state.weather, player.currentBiome, this.state.season);
      this.audio.updateAmbient(this.state.weather, true, this.state.worldTime, dt);
      this.renderer.anim.update(dt, player);
    } else {
      if (input.buildTogglePressed) {
        this.buildingSystem.toggleBuildMode(player);
      }
      if (input.rotatePressed && this.buildingSystem.preview.active) {
        this.buildingSystem.rotatePreview();
      }
      if (input.cancelPressed && this.buildingSystem.preview.active) {
        this.buildingSystem.exitBuildMode();
      }
      if (input.pointerTapped && input.pointerWorldX !== null && input.pointerWorldY !== null) {
        if (this.buildingSystem.preview.active) {
          this.buildingSystem.setPointerTarget(player, input.pointerWorldX, input.pointerWorldY);
        }
      }

      this.playerController.update(player, input, dt);
      this.world.updateStreaming(player.wx, player.wy, 1);

      if (Math.hypot(player.wx - this.startPosRef.wx, player.wy - this.startPosRef.wy) > 2.2) {
        this.tutorialSystem.advanceIfStep('move', 1);
      }

      this.progressionSystem.checkExploration(player, this.world);
      this.buildingSystem.updatePreview(player);

      player.interactionTarget = this.interactionSystem.findTarget(player);
      if (input.actionPressed || (input.actionHeld && player.actionCooldown <= 0 && !this.buildingSystem.preview.active)) {
        this.performAction();
      }
      if (input.secondaryPressed) {
        this.performSecondaryAction();
      }

      const pickupBonus = this.progressionSystem.getPickupRadiusBonus(player);
      this.gatheringSystem.updateDropsAndParticles(player, dt, pickupBonus);
      this.campfireSystem.updateCampfires(dt, this.state.weather);
      this.footprintSystem.update(dt);

      this.survivalSystem.update(player, this.state.worldTime, this.state.weather, dt, false);
      this.envSim.update(dt, this.state, this.state.weather, player.currentBiome, this.state.season);
      this.wildlifeSystem.update(player, dt, this.state.worldTime);
      this.villagerSystem.update(player, this.state.worldTime, this.state.weather, dt);
      this.audio.updateAmbient(this.state.weather, player.nearCampfire, this.state.worldTime, dt);

      if (this.tutorialSystem.getCurrentStep()?.id === 'prepare_night') {
        if (this.state.worldTime >= 0.7 || player.nearCampfire || (RECIPES.length > 0 && player.survivalTimeSeconds > 90)) {
          this.tutorialSystem.advanceIfStep('prepare_night', 1);
        }
      }

      this.renderer.anim.update(dt, player);
      this.camera.follow(player.wx, player.wy, dt, player.wz);
    }

    // Autosave periodically
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= AUTOSAVE_INTERVAL_SECONDS) {
      this.autosaveTimer = 0;
      void this.saveCurrentGame(false);
    }
  }

  private renderFrame(): void {
    if (this.interiorSystem.isInside && this.interiorSystem.active && this.state.phase !== 'TITLE') {
      const tent = this.world.structures.get(this.interiorSystem.active.structureUid);
      this.renderer.renderInterior(
        this.interiorSystem.active,
        tent,
        this.state.player,
        this.camera.state.zoom,
        this.interiorSystem.fadeAlpha
      );
    } else {
      const shake = this.camera.getShakeOffset(this.renderer.anim.elapsed);
      const buildPreview = this.buildingSystem.preview.active
        ? {
            active: true,
            wx: this.buildingSystem.preview.tx,
            wy: this.buildingSystem.preview.ty,
            valid: this.buildingSystem.preview.valid,
            label: this.buildingSystem.preview.reason,
          }
        : null;

      this.renderer.render(
        this.world,
        this.state.player,
        this.camera.state,
        this.state.worldTime,
        this.state.weather,
        this.dropPool.items,
        this.particlePool.items,
        this.wildlifeSystem.entities,
        this.world.villagers,
        this.footprintSystem.pool.items,
        buildPreview,
        shake,
        this.state.phase !== 'TITLE'
      );
    }

    if (this.state.phase === 'PLAYING') {
      this.syncHudNow();
      this.tutorialUI.render(true);
    }

    this.debugOverlay.update(
      this.loop.fps,
      this.loop.frameTimeMs,
      this.state,
      this.world,
      this.renderer.visibleChunkCount,
      this.particlePool.activeCount(),
      this.wildlifeSystem.entities.length,
      this.saveManager.lastSaveStatus
    );
  }

  private buildSavePayload(): GameSaveData {
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      seed: this.state.seed,
      worldTime: this.state.worldTime,
      dayCount: this.state.dayCount,
      season: this.state.season,
      weather: { ...this.state.weather },
      player: structuredClone(this.state.player),
      structures: Array.from(this.world.structures.values()).map((s) => structuredClone(s)),
      modifiedChunks: this.world.exportModifiedChunks(),
      villages: Array.from(this.world.villages.values()).map((v) => structuredClone(v)),
      villagers: this.world.villagers.map((npc) => structuredClone(npc)),
      wildlife: this.wildlifeSystem.entities.map((w) => structuredClone(w)),
      activeInterior: this.interiorSystem.active ? { ...this.interiorSystem.active } : null,
      quests: structuredClone(this.questSystem.quests),
      progression: structuredClone(this.progressionSystem.state),
      tutorial: { ...this.tutorialSystem.state },
      settings: { ...this.state.settings },
    };
  }

  async saveCurrentGame(manual: boolean): Promise<boolean> {
    return this.saveCurrentGameToSlot(this.saveManager.activeSlotIndex, manual);
  }

  async saveCurrentGameToSlot(slotIndex: number, manual: boolean): Promise<boolean> {
    const payload = this.buildSavePayload();
    const res = await this.saveManager.saveToSlot(slotIndex, payload);
    this.events.emit('game:saved', { manual, ok: res.ok });
    if (manual) {
      if (res.ok) {
        this.notifications.push('save', 'Game Saved', `Offline Slot ${slotIndex + 1} updated`);
      } else {
        this.notifications.push('warning', 'Save Failed', res.error ?? 'Storage full');
      }
    }
    return res.ok;
  }
}
