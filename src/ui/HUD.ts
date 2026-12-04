import { BIOME_DEFINITIONS } from '../config/biomes';
import { HOTBAR_SIZE } from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { xpForNextLevel } from '../config/progression';
import { PlayerState, WeatherData } from '../core/Types';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';
import { getSleepDeprivationStage } from '../systems/SurvivalSystem';
import { SeasonKind } from '../core/Types';
import { formatTimePhaseLabel, formatWorldClock, getTimePhase } from '../world/EnvironmentSim';
import { WorldManager } from '../world/WorldManager';
import { pixelSvg } from './PixelIcons';

export interface HUDCallbacks {
  onSelectHotbar: (idx: number) => void;
  onUseHotbarSlot: (idx: number) => void;
  onOpenPanel: (panel: 'inventory' | 'crafting' | 'quests' | 'map' | 'pause' | 'wardrobe') => void;
  onToggleZoom: () => void;
  onActionTap: () => void;
  onSecondaryTap: () => void;
  onBuildToggle: () => void;
  onJumpTap?: () => void;
}

export interface PinnedRecipeHudInfo {
  title: string;
  progressText: string;
  ready: boolean;
}

export class HUD {
  public readonly container: HTMLElement;
  public readonly joyZone: HTMLElement;
  public readonly joyRing: HTMLElement;
  public readonly joyKnob: HTMLElement;
  public readonly actionBtn: HTMLButtonElement;
  public readonly secondaryBtn: HTMLButtonElement;
  public readonly sprintBtn: HTMLButtonElement;
  public readonly buildBtn: HTMLButtonElement;
  public readonly jumpBtn: HTMLButtonElement;

  private hpBar!: HTMLElement;
  private hpText!: HTMLElement;
  private hungerBar!: HTMLElement;
  private hungerText!: HTMLElement;
  private thirstBar!: HTMLElement;
  private thirstText!: HTMLElement;
  private warmthBar!: HTMLElement;
  private warmthText!: HTMLElement;
  private sleepBar!: HTMLElement;
  private sleepText!: HTMLElement;
  private levelText!: HTMLElement;
  private coinText!: HTMLElement;
  private xpBar!: HTMLElement;
  private buffsRow!: HTMLElement;

  private staminaWrap!: HTMLElement;
  private staminaBar!: HTMLElement;

  private dayTimeText!: HTMLElement;
  private biomeWeatherText!: HTMLElement;
  private compassText!: HTMLElement;
  private pinnedEl!: HTMLElement;

  private hotbarEls: HTMLButtonElement[] = [];
  private actionIconEl!: HTMLElement;
  private actionLabelEl!: HTMLElement;
  private secondaryIconEl!: HTMLElement;
  private secondaryLabelEl!: HTMLElement;
  private buildIconEl!: HTMLElement;
  private buildLabelEl!: HTMLElement;
  private lastSelectedSlot = -1;
  private lastSlotSignatures: string[] = Array.from({ length: HOTBAR_SIZE }, () => '');

  constructor(
    root: HTMLElement,
    private readonly atlas: PixelSpriteAtlas,
    private readonly callbacks: HUDCallbacks
  ) {
    this.container = document.createElement('div');
    this.container.className = 'pf-hud hidden';

    const topLeft = document.createElement('div');
    topLeft.className = 'pf-hud-panel pf-hud-stats';
    topLeft.innerHTML = `
      <div class="pf-stat-row">
        <span class="pf-stat-ico" title="Health">${pixelSvg('hp', 14)}</span>
        <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-hp" data-stat="hp"></div></div>
        <span class="pf-stat-val tabular-nums" data-val="hp">100</span>
      </div>
      <div class="pf-stat-row">
        <span class="pf-stat-ico" title="Hunger">${pixelSvg('food', 14)}</span>
        <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-hunger" data-stat="hunger"></div></div>
        <span class="pf-stat-val tabular-nums" data-val="hunger">100</span>
      </div>
      <div class="pf-stat-row">
        <span class="pf-stat-ico" title="Thirst">${pixelSvg('water', 14)}</span>
        <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-thirst" data-stat="thirst"></div></div>
        <span class="pf-stat-val tabular-nums" data-val="thirst">100</span>
      </div>
      <div class="pf-stat-row">
        <span class="pf-stat-ico" title="Warmth">${pixelSvg('warm', 14)}</span>
        <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-warmth" data-stat="warmth"></div></div>
        <span class="pf-stat-val tabular-nums" data-val="warmth">100</span>
      </div>
      <div class="pf-stat-row">
        <span class="pf-stat-ico" title="Energy / Sleep">${pixelSvg('sleep', 14)}</span>
        <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-sleep" data-stat="sleep"></div></div>
        <span class="pf-stat-val tabular-nums" data-val="sleep">100</span>
      </div>
      <div class="pf-xp-row">
        <span class="pf-level-text tabular-nums" data-val="level">Lv 1</span>
        <div class="pf-xp-track"><div class="pf-xp-fill" data-stat="xp"></div></div>
        <span class="pf-coin-inline tabular-nums" data-val="coins">${pixelSvg('coin', 12)}<span>25</span></span>
      </div>
      <div class="pf-buffs-row hidden" data-role="buffs"></div>
    `;

    this.hpBar = topLeft.querySelector('[data-stat="hp"]')!;
    this.hpText = topLeft.querySelector('[data-val="hp"]')!;
    this.hungerBar = topLeft.querySelector('[data-stat="hunger"]')!;
    this.hungerText = topLeft.querySelector('[data-val="hunger"]')!;
    this.thirstBar = topLeft.querySelector('[data-stat="thirst"]')!;
    this.thirstText = topLeft.querySelector('[data-val="thirst"]')!;
    this.warmthBar = topLeft.querySelector('[data-stat="warmth"]')!;
    this.warmthText = topLeft.querySelector('[data-val="warmth"]')!;
    this.sleepBar = topLeft.querySelector('[data-stat="sleep"]')!;
    this.sleepText = topLeft.querySelector('[data-val="sleep"]')!;
    this.levelText = topLeft.querySelector('[data-val="level"]')!;
    this.coinText = topLeft.querySelector('[data-val="coins"] > span')!;
    this.xpBar = topLeft.querySelector('[data-stat="xp"]')!;
    this.buffsRow = topLeft.querySelector('[data-role="buffs"]')!;

    const topRight = document.createElement('div');
    topRight.className = 'pf-hud-top-right';

    const worldCard = document.createElement('div');
    worldCard.className = 'pf-hud-panel pf-hud-world';
    this.dayTimeText = document.createElement('div');
    this.dayTimeText.className = 'pf-world-primary tabular-nums';
    this.biomeWeatherText = document.createElement('div');
    this.biomeWeatherText.className = 'pf-world-sub';
    this.compassText = document.createElement('div');
    this.compassText.className = 'pf-world-compass tabular-nums';

    worldCard.appendChild(this.dayTimeText);
    worldCard.appendChild(this.biomeWeatherText);
    worldCard.appendChild(this.compassText);

    const quickRow = document.createElement('div');
    quickRow.className = 'pf-quick-buttons';

    const makeQuickBtn = (
      iconId: 'bag' | 'craft' | 'quests' | 'map' | 'menu' | 'wardrobe',
      panel: 'inventory' | 'crafting' | 'quests' | 'map' | 'pause' | 'wardrobe',
      aria: string
    ) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-icon-btn';
      btn.innerHTML = pixelSvg(iconId, 19);
      btn.title = aria;
      btn.setAttribute('aria-label', aria);
      btn.addEventListener('click', () => this.callbacks.onOpenPanel(panel));
      return btn;
    };

    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'pf-icon-btn';
    zoomBtn.innerHTML = pixelSvg('zoom', 19);
    zoomBtn.title = 'Cycle Camera Zoom';
    zoomBtn.setAttribute('aria-label', 'Cycle Camera Zoom');
    zoomBtn.addEventListener('click', () => this.callbacks.onToggleZoom());

    quickRow.appendChild(zoomBtn);
    quickRow.appendChild(makeQuickBtn('wardrobe', 'wardrobe', 'Open Wardrobe & Style'));
    quickRow.appendChild(makeQuickBtn('bag', 'inventory', 'Open Backpack'));
    quickRow.appendChild(makeQuickBtn('craft', 'crafting', 'Open Crafting'));
    quickRow.appendChild(makeQuickBtn('quests', 'quests', 'Open Journal & Quests'));
    quickRow.appendChild(makeQuickBtn('map', 'map', 'Open World Map'));
    quickRow.appendChild(makeQuickBtn('menu', 'pause', 'Open Pause Menu'));

    this.pinnedEl = document.createElement('div');
    this.pinnedEl.className = 'pf-hud-panel pf-pinned-recipe hidden';

    topRight.appendChild(worldCard);
    topRight.appendChild(quickRow);
    topRight.appendChild(this.pinnedEl);

    this.joyZone = document.createElement('div');
    this.joyZone.className = 'pf-joystick-zone';
    this.joyZone.setAttribute('aria-label', 'Movement Joystick');
    this.joyRing = document.createElement('div');
    this.joyRing.className = 'pf-joystick-ring';
    this.joyKnob = document.createElement('div');
    this.joyKnob.className = 'pf-joystick-knob';
    this.joyRing.appendChild(this.joyKnob);
    this.joyZone.appendChild(this.joyRing);

    const centerWrap = document.createElement('div');
    centerWrap.className = 'pf-hotbar-wrap';

    this.staminaWrap = document.createElement('div');
    this.staminaWrap.className = 'pf-stamina-wrap hidden';
    this.staminaWrap.innerHTML = `<div class="pf-stamina-track"><div class="pf-stamina-fill"></div></div>`;
    this.staminaBar = this.staminaWrap.querySelector('.pf-stamina-fill')!;

    const hotbar = document.createElement('div');
    hotbar.className = 'pf-hotbar';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'pf-hotbar-slot';
      slotBtn.setAttribute('aria-label', `Hand Slot ${i + 1}`);
      slotBtn.addEventListener('click', () => {
        if (this.lastSelectedSlot === i) {
          this.callbacks.onUseHotbarSlot(i);
        } else {
          this.lastSelectedSlot = i;
          this.callbacks.onSelectHotbar(i);
        }
      });
      hotbar.appendChild(slotBtn);
      this.hotbarEls.push(slotBtn);
    }

    centerWrap.appendChild(this.staminaWrap);
    centerWrap.appendChild(hotbar);

    const rightControls = document.createElement('div');
    rightControls.className = 'pf-action-cluster';

    const secondaryCol = document.createElement('div');
    secondaryCol.className = 'pf-action-secondary';

    this.sprintBtn = document.createElement('button');
    this.sprintBtn.type = 'button';
    this.sprintBtn.className = 'pf-circle-btn pf-btn-sprint';
    this.sprintBtn.innerHTML = `${pixelSvg('sprint', 18)}`;
    this.sprintBtn.title = 'Sprint';
    this.sprintBtn.setAttribute('aria-label', 'Sprint');

    this.buildBtn = document.createElement('button');
    this.buildBtn.type = 'button';
    this.buildBtn.className = 'pf-circle-btn pf-btn-build';
    this.buildIconEl = document.createElement('span');
    this.buildIconEl.className = 'pf-btn-ico';
    this.buildIconEl.innerHTML = pixelSvg('build', 16);
    this.buildLabelEl = document.createElement('span');
    this.buildLabelEl.className = 'pf-mini-label';
    this.buildLabelEl.textContent = 'Build';
    this.buildBtn.appendChild(this.buildIconEl);
    this.buildBtn.appendChild(this.buildLabelEl);
    this.buildBtn.setAttribute('aria-label', 'Toggle Build Mode');
    this.buildBtn.addEventListener('click', () => this.callbacks.onBuildToggle());

    this.secondaryBtn = document.createElement('button');
    this.secondaryBtn.type = 'button';
    this.secondaryBtn.className = 'pf-circle-btn pf-btn-subaction hidden';
    this.secondaryIconEl = document.createElement('span');
    this.secondaryIconEl.className = 'pf-btn-ico';
    this.secondaryLabelEl = document.createElement('span');
    this.secondaryLabelEl.className = 'pf-mini-label';
    this.secondaryBtn.appendChild(this.secondaryIconEl);
    this.secondaryBtn.appendChild(this.secondaryLabelEl);
    this.secondaryBtn.setAttribute('aria-label', 'Secondary Action');
    this.secondaryBtn.addEventListener('click', () => this.callbacks.onSecondaryTap());

    this.jumpBtn = document.createElement('button');
    this.jumpBtn.type = 'button';
    this.jumpBtn.className = 'pf-circle-btn pf-btn-jump';
    this.jumpBtn.innerHTML = `<span class="pf-btn-ico">${pixelSvg('jump', 17)}</span><span class="pf-mini-label">Jump</span>`;
    this.jumpBtn.title = 'Jump (Space / V) — Clears 1-level ledges';
    this.jumpBtn.setAttribute('aria-label', 'Jump');
    this.jumpBtn.addEventListener('click', () => this.callbacks.onJumpTap?.());

    secondaryCol.appendChild(this.secondaryBtn);
    secondaryCol.appendChild(this.jumpBtn);
    secondaryCol.appendChild(this.sprintBtn);
    secondaryCol.appendChild(this.buildBtn);

    this.actionBtn = document.createElement('button');
    this.actionBtn.type = 'button';
    this.actionBtn.className = 'pf-action-btn';
    this.actionIconEl = document.createElement('span');
    this.actionIconEl.className = 'pf-action-icon';
    this.actionLabelEl = document.createElement('span');
    this.actionLabelEl.className = 'pf-action-label';
    this.actionLabelEl.textContent = 'Action';
    this.actionBtn.appendChild(this.actionIconEl);
    this.actionBtn.appendChild(this.actionLabelEl);
    this.actionBtn.addEventListener('click', () => this.callbacks.onActionTap());

    rightControls.appendChild(secondaryCol);
    rightControls.appendChild(this.actionBtn);

    this.container.appendChild(topLeft);
    this.container.appendChild(topRight);
    this.container.appendChild(this.joyZone);
    this.container.appendChild(centerWrap);
    this.container.appendChild(rightControls);
    root.appendChild(this.container);
  }

  setVisible(visible: boolean): void {
    this.container.classList.toggle('hidden', !visible);
  }

  setTouchControlsVisible(showTouch: boolean): void {
    this.joyZone.classList.toggle('pf-touch-hidden', !showTouch);
    this.sprintBtn.classList.toggle('pf-touch-hidden', !showTouch);
  }

  update(
    player: PlayerState,
    worldTime: number,
    dayCount: number,
    weather: WeatherData,
    world: WorldManager,
    buildModeActive: boolean,
    isInsideTent = false,
    pinnedRecipe: PinnedRecipeHudInfo | null = null,
    season: SeasonKind = 'SPRING'
  ): void {
    this.lastSelectedSlot = player.inventory.selectedHotbarIndex;

    const s = player.stats;
    this.updateBar(this.hpBar, this.hpText, s.health, s.maxHealth, 25);
    this.updateBar(this.hungerBar, this.hungerText, s.hunger, s.maxHunger, 25);
    this.updateBar(this.thirstBar, this.thirstText, s.thirst, s.maxThirst, 25);
    this.updateBar(this.warmthBar, this.warmthText, s.warmth, s.maxWarmth, 25);
    this.updateBar(this.sleepBar, this.sleepText, s.sleep, s.maxSleep, 35);

    this.levelText.textContent = `Lv ${player.level}`;
    this.coinText.textContent = String(player.coins);
    const needed = xpForNextLevel(player.level);
    this.xpBar.style.width = `${Math.min(100, Math.round((player.xp / needed) * 100))}%`;

    const buffs = player.buffs ?? [];
    if (buffs.length > 0) {
      this.buffsRow.classList.remove('hidden');
      this.buffsRow.textContent = buffs
        .map((b) => `${b.label} ${Math.ceil(b.remainingSeconds)}s`)
        .join(' · ');
    } else {
      this.buffsRow.classList.add('hidden');
    }

    const sleepStage = getSleepDeprivationStage(s.sleep);
    const showStamina =
      player.isSprinting ||
      player.isSwimming ||
      player.isJumping ||
      player.actionTimer > 0 ||
      s.stamina < s.maxStamina - 2 ||
      sleepStage > 0;
    this.staminaWrap.classList.toggle('hidden', !showStamina);
    this.staminaBar.style.width = `${Math.round((s.stamina / s.maxStamina) * 100)}%`;

    this.jumpBtn.classList.toggle('active', player.isJumping);

    const clock = formatWorldClock(worldTime);
    const phaseLabel = formatTimePhaseLabel(getTimePhase(worldTime));
    const seasonLabel = season[0] + season.slice(1).toLowerCase();
    this.dayTimeText.textContent = `${seasonLabel} · Day ${dayCount} · ${clock} · ${phaseLabel}`;

    const biomeName = isInsideTent ? 'Sheltered Interior' : BIOME_DEFINITIONS[player.currentBiome].name;
    const weatherLabel = this.formatWeatherName(weather);
    const waterTag = player.ridingRaft ? ' · Rafting' : player.isSwimming ? ' · Swimming' : '';
    this.biomeWeatherText.innerHTML = `<span class="pf-weather-inline">${pixelSvg(weather.state, 13)}</span> ${biomeName} · ${weatherLabel}${waterTag}`;

    this.compassText.textContent = isInsideTent ? 'Cozy Refuge' : this.formatBeaconCompass(player, world);

    if (pinnedRecipe) {
      this.pinnedEl.classList.remove('hidden');
      this.pinnedEl.innerHTML = `
        <div class="pf-pinned-title">${pinnedRecipe.title}</div>
        <div class="pf-pinned-sub tabular-nums ${pinnedRecipe.ready ? 'ready' : ''}">${pinnedRecipe.progressText}</div>
      `;
    } else {
      this.pinnedEl.classList.add('hidden');
    }

    for (let i = 0; i < this.hotbarEls.length; i++) {
      const btn = this.hotbarEls[i];
      const slot = player.inventory.slots[i];
      const selected = i === player.inventory.selectedHotbarIndex;
      btn.classList.toggle('selected', selected);

      const sig = slot?.itemId
        ? `${slot.itemId}|${slot.count}|${slot.charges ?? ''}|${slot.durability ?? ''}`
        : '';
      if (this.lastSlotSignatures[i] === sig) continue;
      this.lastSlotSignatures[i] = sig;

      if (!slot || !slot.itemId) {
        btn.innerHTML = `<span class="pf-slot-num">${i + 1}</span>`;
        continue;
      }

      const iconUrl = this.atlas.getItemIconDataUrl(slot.itemId);
      const def = ITEM_DEFINITIONS[slot.itemId];
      let subBadge = '';
      if (slot.count > 1) {
        subBadge = `<span class="pf-slot-count tabular-nums">${slot.count}</span>`;
      } else if (slot.charges !== undefined) {
        subBadge = `<span class="pf-slot-count tabular-nums">${slot.charges}/3</span>`;
      } else if (slot.durability !== undefined && slot.maxDurability) {
        const pct = Math.round((slot.durability / slot.maxDurability) * 100);
        subBadge = `<span class="pf-durability"><span style="width:${pct}%"></span></span>`;
      }
      btn.innerHTML = `
        <span class="pf-slot-num">${i + 1}</span>
        <img src="${iconUrl}" alt="${def.name}" class="pf-slot-icon" />
        ${subBadge}
      `;
    }

    const target = player.interactionTarget;
    if (buildModeActive) {
      this.actionIconEl.innerHTML = pixelSvg('build', 20);
      this.actionLabelEl.textContent = target?.label ?? 'Place';
      this.actionBtn.disabled = target?.label === 'Blocked';
      this.buildIconEl.innerHTML = pixelSvg('cancel', 15);
      this.buildLabelEl.textContent = 'Cancel';
      this.buildBtn.classList.add('active');

      this.secondaryBtn.classList.remove('hidden');
      this.secondaryIconEl.innerHTML = pixelSvg('rotate', 15);
      this.secondaryLabelEl.textContent = 'Rotate';
    } else {
      this.buildIconEl.innerHTML = pixelSvg('build', 15);
      this.buildLabelEl.textContent = 'Build';
      this.buildBtn.classList.remove('active');

      if (target && target.kind !== 'none') {
        this.actionIconEl.innerHTML = pixelSvg(target.kind, 20);
        this.actionLabelEl.textContent = target.label;
        this.actionBtn.disabled = false;
      } else {
        this.actionIconEl.innerHTML = pixelSvg('gather', 18);
        this.actionLabelEl.textContent = 'Idle';
        this.actionBtn.disabled = true;
      }

      if (target?.secondaryKind && target.secondaryLabel) {
        this.secondaryBtn.classList.remove('hidden');
        this.secondaryIconEl.innerHTML = pixelSvg(target.secondaryKind, 15);
        this.secondaryLabelEl.textContent = target.secondaryLabel;
      } else {
        this.secondaryBtn.classList.add('hidden');
      }
    }
  }

  private updateBar(bar: HTMLElement, valEl: HTMLElement, val: number, max: number, dangerThreshold: number): void {
    const pct = Math.max(0, Math.min(100, Math.round((val / max) * 100)));
    bar.style.width = `${pct}%`;
    const isDanger = val <= dangerThreshold;
    valEl.textContent = isDanger ? `${Math.ceil(val)}!` : `${Math.ceil(val)}`;
    bar.parentElement?.parentElement?.classList.toggle('danger', isDanger);
  }

  private formatWeatherName(weather: WeatherData): string {
    switch (weather.state) {
      case 'LIGHT_RAIN': return 'Light Rain';
      case 'HEAVY_RAIN': return 'Heavy Rain';
      case 'SNOWFALL': return 'Snow';
      case 'SNOWSTORM': return 'Blizzard';
      default: return weather.state[0] + weather.state.slice(1).toLowerCase();
    }
  }

  private formatBeaconCompass(player: PlayerState, world: WorldManager): string {
    let targetX = player.respawnWx;
    let targetY = player.respawnWy;
    let label = 'Camp';
    let bestDist = Infinity;

    for (const s of world.structures.values()) {
      if (s.kind === 'beacon' && s.isActive) {
        const d = Math.hypot(s.wx - player.wx, s.wy - player.wy);
        if (d < bestDist) {
          bestDist = d;
          targetX = s.wx;
          targetY = s.wy;
          label = 'Beacon';
        }
      }
    }

    for (const v of world.villages.values()) {
      const d = Math.hypot(v.centerWx - player.wx, v.centerWy - player.wy);
      if (d < bestDist && (v.discovered || d < 45)) {
        bestDist = d;
        targetX = v.centerWx;
        targetY = v.centerWy;
        label = v.discovered ? 'Village' : 'Smoke';
      }
    }

    const dx = targetX - player.wx;
    const dy = targetY - player.wy;
    const dist = Math.round(Math.hypot(dx, dy));
    if (dist <= 4) return `${label} · Near`;

    const sx = dx - dy;
    const sy = dx + dy;
    const ns = sy < -0.5 ? 'N' : sy > 0.5 ? 'S' : '';
    const ew = sx > 0.5 ? 'E' : sx < -0.5 ? 'W' : '';
    return `${label} ${ns}${ew} · ${dist}m`;
  }
}
