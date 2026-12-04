import { BIOME_DEFINITIONS } from '../config/biomes';
import { EventBus } from '../core/EventBus';
import { GameSettings, SaveSlotMeta, WorldGenPreset } from '../core/Types';
import { HUD } from './HUD';
import { NotificationUI } from './NotificationUI';
import { PWAInstallManager } from './PWAInstall';
import { TutorialUI } from './TutorialUI';

export interface TitleScreenCallbacks {
  onNewGame: (seed?: number, preset?: WorldGenPreset) => void;
  onContinue: () => void;
  onCustomizeTitle: () => void;
  onManageSaves: () => void;
  onOpenSettings: () => void;
}

export interface SaveSlotsModalActions {
  canSaveCurrent: boolean;
  onSelectLoad: (slotIndex: number) => Promise<void> | void;
  onSaveToSlot: (slotIndex: number) => Promise<void> | void;
  onDeleteSlot: (slotIndex: number) => Promise<void> | void;
  onExportJson: (slotIndex: number) => Promise<string | null> | string | null;
  onImportJson: (slotIndex: number, rawJson: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export interface CloseableModal {
  isOpen: boolean;
  close(): void;
}

export class UIManager {
  public readonly root: HTMLElement;
  private titleEl: HTMLElement;
  private continueBtn: HTMLButtonElement;
  private seedInput: HTMLInputElement;
  private creditsModal: HTMLElement;
  private deathBanner: HTMLElement;
  private offlineBanner: HTMLElement;
  private titleInstallSlot: HTMLElement;
  private selectedPreset: WorldGenPreset = 'classic';

  private activeOverlay: HTMLElement | null = null;
  private activeOverlayOnClose: (() => void) | null = null;

  public readonly overlayModal: CloseableModal = {
    get isOpen(): boolean {
      return selfRef.activeOverlay !== null;
    },
    close(): void {
      selfRef.closeActiveOverlay();
    },
  };

  constructor(
    appRoot: HTMLElement,
    private readonly pwa: PWAInstallManager,
    events: EventBus,
    titleCallbacks: TitleScreenCallbacks
  ) {
    selfRef = this;
    this.root = appRoot;
    this.root.innerHTML = '';

    // Main canvas
    const canvas = document.createElement('canvas');
    canvas.id = 'game-canvas';
    canvas.className = 'pf-canvas';
    this.root.appendChild(canvas);

    // Offline banner
    this.offlineBanner = document.createElement('div');
    this.offlineBanner.className = 'pf-offline-banner hidden';
    this.offlineBanner.textContent = 'Offline Mode · Local Storage Active';
    this.root.appendChild(this.offlineBanner);

    // Title Screen Overlay
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'pf-title-screen';
    this.titleEl.innerHTML = `
      <div class="pf-title-card">
        <div class="pf-title-kicker">Offline Isometric Pixel Survival</div>
        <h1 class="pf-title-logo">Pixel Frontier</h1>
        <p class="pf-title-sub">Explore multi-tier jungles, sunken rivers, villages & cozy cottages—100% offline with local slots and explorer customization.</p>
        <div class="pf-title-seed">
          <label for="pf-seed-input">World Seed (optional)</label>
          <input id="pf-seed-input" type="text" inputmode="numeric" placeholder="Random Frontier Seed" maxlength="12" />
        </div>
        <div class="pf-title-seed">
          <label>World Landscape</label>
          <div class="pf-detail-actions" data-role="preset-chips">
            <button type="button" class="pf-filter-chip active" data-preset="classic">Classic</button>
            <button type="button" class="pf-filter-chip" data-preset="archipelago">Archipelago</button>
            <button type="button" class="pf-filter-chip" data-preset="highlands">Highlands</button>
            <button type="button" class="pf-filter-chip" data-preset="jungle">Jungle</button>
          </div>
        </div>
        <div class="pf-title-actions">
          <button type="button" class="pf-btn-primary" data-action="continue">Continue Adventure</button>
          <button type="button" class="pf-btn-secondary" data-action="new">New Frontier</button>
          <div class="pf-title-subrow">
            <button type="button" class="pf-btn-secondary" data-action="customize">Customize Look</button>
            <button type="button" class="pf-btn-secondary" data-action="saves">Save Slots (5)</button>
          </div>
          <div class="pf-title-subrow">
            <button type="button" class="pf-btn-secondary" data-action="settings">Settings</button>
            <button type="button" class="pf-btn-secondary" data-action="credits">Guide & Controls</button>
          </div>
          <div data-role="title-install"></div>
        </div>
      </div>
    `;

    this.continueBtn = this.titleEl.querySelector('[data-action="continue"]')!;
    this.seedInput = this.titleEl.querySelector('#pf-seed-input')!;
    this.titleInstallSlot = this.titleEl.querySelector('[data-role="title-install"]')!;

    const presetButtons = Array.from(this.titleEl.querySelectorAll<HTMLButtonElement>('[data-preset]'));
    for (const btn of presetButtons) {
      btn.addEventListener('click', () => {
        const nextPreset = (btn.dataset.preset as WorldGenPreset) || 'classic';
        this.selectedPreset = nextPreset;
        for (const other of presetButtons) {
          other.classList.toggle('active', other === btn);
        }
      });
    }

    this.continueBtn.addEventListener('click', () => titleCallbacks.onContinue());
    this.titleEl.querySelector('[data-action="new"]')!.addEventListener('click', () => {
      const raw = this.seedInput.value.trim();
      const parsed = raw ? Math.abs(parseInt(raw, 10) || this.hashString(raw)) : undefined;
      titleCallbacks.onNewGame(parsed, this.selectedPreset);
    });
    this.titleEl.querySelector('[data-action="customize"]')!.addEventListener('click', () => titleCallbacks.onCustomizeTitle());
    this.titleEl.querySelector('[data-action="saves"]')!.addEventListener('click', () => titleCallbacks.onManageSaves());
    this.titleEl.querySelector('[data-action="settings"]')!.addEventListener('click', () => titleCallbacks.onOpenSettings());
    this.titleEl.querySelector('[data-action="credits"]')!.addEventListener('click', () => {
      this.creditsModal.classList.remove('hidden');
    });

    // Credits Modal
    this.creditsModal = document.createElement('div');
    this.creditsModal.className = 'pf-drawer hidden';
    this.creditsModal.innerHTML = `
      <div class="pf-panel-card">
        <div class="pf-panel-header">
          <h2>Frontier Field Guide</h2>
          <button type="button" class="pf-btn-close">Close</button>
        </div>
        <p class="pf-credits-text">
          Pixel Frontier runs 100% offline with deterministic multi-elevation worlds, dense lush jungles, sunken lakes & waterfalls, swimming & wooden rafts, villager markets, tailoring looms, blacksmith anvils, and cozy tent/cottage interiors.
        </p>
        <p class="pf-credits-text">
          Controls: Floating touch joystick & contextual action buttons on mobile, or WASD / Arrows + Space/E (Action), F (Secondary / Fish / Water / Feed), R (Rotate Build), Shift (Sprint), B (Build), 1-8 (Hand Slots), I (Backpack), C (Craft), J (Journal), M (Map), Esc (Pause).
        </p>
      </div>
    `;
    this.creditsModal.querySelector('.pf-btn-close')!.addEventListener('click', () => {
      this.creditsModal.classList.add('hidden');
    });

    // Death Banner
    this.deathBanner = document.createElement('div');
    this.deathBanner.className = 'pf-death-overlay hidden';
    this.deathBanner.innerHTML = `
      <div class="pf-death-card">
        <h2>You Collapsed</h2>
        <p>Recovering at your safe haven...</p>
      </div>
    `;

    this.root.appendChild(this.titleEl);
    this.root.appendChild(this.creditsModal);
    this.root.appendChild(this.deathBanner);

    events.on('player:died', () => this.deathBanner.classList.remove('hidden'));
    events.on('player:respawned', () => this.deathBanner.classList.add('hidden'));

    this.pwa.subscribe(() => this.refreshPWAIndicators());
    this.refreshPWAIndicators();
  }

  getCanvas(): HTMLCanvasElement {
    return this.root.querySelector('#game-canvas')!;
  }

  setTitleVisible(visible: boolean, hasSave: boolean): void {
    this.titleEl.classList.toggle('hidden', !visible);
    this.continueBtn.disabled = !hasSave;
    this.continueBtn.classList.toggle('hidden', !hasSave);
  }

  applySettings(settings: GameSettings): void {
    this.root.style.setProperty('--pf-ui-scale', String(settings.uiScale));
    this.root.style.setProperty('--pf-btn-scale', String(settings.buttonSize));
    this.root.classList.toggle('pf-reduced-motion', settings.reducedMotion);
    this.root.classList.toggle('pf-high-contrast', settings.highContrast);
  }

  isAnyModalOpen(...modals: CloseableModal[]): boolean {
    return this.activeOverlay !== null || modals.some((m) => m.isOpen);
  }

  closeAllModals(...modals: CloseableModal[]): void {
    this.closeActiveOverlay();
    for (const m of modals) {
      if (m.isOpen) m.close();
    }
  }

  closeActiveOverlay(): void {
    if (this.activeOverlay) {
      this.activeOverlay.remove();
      this.activeOverlay = null;
      const cb = this.activeOverlayOnClose;
      this.activeOverlayOnClose = null;
      cb?.();
    }
  }

  openSignpostModal(initialText: string, onSave: (text: string) => void, onClose?: () => void): void {
    this.closeActiveOverlay();
    const drawer = document.createElement('div');
    drawer.className = 'pf-drawer';
    drawer.innerHTML = `
      <div class="pf-panel-card">
        <div class="pf-panel-header">
          <h2>Edit Wooden Signpost</h2>
          <button type="button" class="pf-btn-close" data-action="cancel">Close</button>
        </div>
        <p class="pf-credits-text">Carve a short label so this landmark shows on your Frontier Map.</p>
        <input type="text" class="pf-input" data-role="sign-input" maxlength="28" placeholder="e.g., Orchard Camp, North Trail..." />
        <div class="pf-panel-footer">
          <button type="button" class="pf-btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="pf-btn-primary" data-action="save">Carve Sign</button>
        </div>
      </div>
    `;
    const input = drawer.querySelector<HTMLInputElement>('[data-role="sign-input"]')!;
    input.value = initialText;
    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) this.closeActiveOverlay();
    });
    drawer.querySelectorAll('[data-action="cancel"]').forEach((b) =>
      b.addEventListener('click', () => this.closeActiveOverlay())
    );
    drawer.querySelector('[data-action="save"]')!.addEventListener('click', () => {
      onSave(input.value.trim().slice(0, 28) || 'Trail Marker');
      this.closeActiveOverlay();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onSave(input.value.trim().slice(0, 28) || 'Trail Marker');
        this.closeActiveOverlay();
      }
    });

    this.activeOverlay = drawer;
    this.activeOverlayOnClose = onClose ?? null;
    this.root.appendChild(drawer);
    setTimeout(() => input.focus(), 20);
  }

  openWaystoneModal(
    currentUid: string,
    waystones: { uid: string; label: string; wx: number; wy: number; biome: string }[],
    onWarp: (wx: number, wy: number) => void,
    onClose?: () => void
  ): void {
    this.closeActiveOverlay();
    const drawer = document.createElement('div');
    drawer.className = 'pf-drawer';
    drawer.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <div>
            <h2>Waystone Fast-Travel Network</h2>
            <div class="pf-inv-sub">${waystones.length} attuned waystone${waystones.length === 1 ? '' : 's'} discovered</div>
          </div>
          <button type="button" class="pf-btn-close" data-action="close">Close</button>
        </div>
        <div class="pf-quest-list" data-role="list"></div>
      </div>
    `;
    const list = drawer.querySelector('[data-role="list"]')!;
    if (waystones.length <= 1) {
      list.innerHTML = `<div class="pf-empty-detail">Place a second Waystone anywhere in the world to travel instantaneously between them.</div>`;
    } else {
      for (const ws of waystones) {
        const isCurrent = ws.uid === currentUid;
        const card = document.createElement('div');
        card.className = 'pf-recipe-card';
        const biomeName = BIOME_DEFINITIONS[ws.biome as keyof typeof BIOME_DEFINITIONS]?.name ?? ws.biome;
        card.innerHTML = `
          <div>
            <div class="pf-recipe-title">${ws.label}</div>
            <div class="pf-recipe-desc tabular-nums">${biomeName} · (${Math.round(ws.wx)}, ${Math.round(ws.wy)})</div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isCurrent ? 'pf-btn-secondary' : 'pf-btn-primary';
        btn.disabled = isCurrent;
        btn.textContent = isCurrent ? 'Here' : 'Travel';
        btn.addEventListener('click', () => {
          this.closeActiveOverlay();
          onWarp(ws.wx, ws.wy);
        });
        card.appendChild(btn);
        list.appendChild(card);
      }
    }

    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) this.closeActiveOverlay();
    });
    drawer.querySelector('[data-action="close"]')!.addEventListener('click', () => this.closeActiveOverlay());

    this.activeOverlay = drawer;
    this.activeOverlayOnClose = onClose ?? null;
    this.root.appendChild(drawer);
  }

  openSaveSlotsModal(
    getSlots: () => Promise<SaveSlotMeta[]>,
    activeSlot: number,
    actions: SaveSlotsModalActions,
    onClose?: () => void
  ): void {
    this.closeActiveOverlay();
    let currentActive = activeSlot;
    let pendingDeleteSlot: number | null = null;
    let statusMsg = '';

    const drawer = document.createElement('div');
    drawer.className = 'pf-drawer';
    drawer.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <div>
            <h2>Offline Save Slots & Backups</h2>
            <div class="pf-inv-sub">Stored 100% locally in your browser · Zero account required</div>
          </div>
          <button type="button" class="pf-btn-close" data-action="close">Close</button>
        </div>
        <div class="pf-saves-list" data-role="slots"></div>
        <div class="pf-fuel-box">
          <div class="pf-section-label">Offline JSON Backup Import (Restores into Active Slot)</div>
          <div class="pf-blueprint-row">
            <input type="text" class="pf-input" data-role="import-input" placeholder="Paste exported save JSON here or choose a .json file..." />
            <label class="pf-btn-secondary" style="cursor:pointer;">
              <span>File</span>
              <input type="file" accept=".json,application/json" data-role="import-file" class="hidden" />
            </label>
            <button type="button" class="pf-btn-primary" data-action="import-json">Import</button>
          </div>
          <div class="pf-trade-msg" data-role="status"></div>
        </div>
      </div>
    `;

    const slotsEl = drawer.querySelector('[data-role="slots"]')!;
    const statusEl = drawer.querySelector('[data-role="status"]')!;
    const importInput = drawer.querySelector<HTMLInputElement>('[data-role="import-input"]')!;
    const importFile = drawer.querySelector<HTMLInputElement>('[data-role="import-file"]')!;

    const renderSlots = async () => {
      const slots = await getSlots();
      slotsEl.innerHTML = '';
      statusEl.textContent = statusMsg;
      for (const meta of slots) {
        const isCurrent = meta.slotIndex === currentActive;
        const card = document.createElement('div');
        card.className = `pf-save-slot-card ${isCurrent ? 'active' : ''}`;
        const biomeName = BIOME_DEFINITIONS[meta.biome]?.name ?? meta.biome;
        const dateStr = meta.exists ? new Date(meta.savedAt).toLocaleString() : 'Empty Offline Slot';
        const summary = meta.exists
          ? `${meta.characterName} · Lv ${meta.level} · Day ${meta.dayCount} · ${biomeName} · Seed #${meta.seed}`
          : 'Ready for a new frontier or manual save';

        card.innerHTML = `
          <div>
            <div class="pf-recipe-title tabular-nums">Slot ${meta.slotIndex + 1}${isCurrent ? ' · Active' : ''}</div>
            <div class="pf-recipe-desc">${summary}</div>
            <div class="pf-detail-meta tabular-nums">${dateStr}</div>
          </div>
          <div class="pf-detail-actions" data-role="btns"></div>
        `;
        const btns = card.querySelector('[data-role="btns"]')!;

        if (meta.exists) {
          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = 'pf-btn-primary';
          loadBtn.textContent = 'Load';
          loadBtn.addEventListener('click', async () => {
            currentActive = meta.slotIndex;
            this.closeActiveOverlay();
            await actions.onSelectLoad(meta.slotIndex);
          });
          btns.appendChild(loadBtn);

          const exportBtn = document.createElement('button');
          exportBtn.type = 'button';
          exportBtn.className = 'pf-btn-secondary';
          exportBtn.textContent = 'Export';
          exportBtn.addEventListener('click', async () => {
            const json = await actions.onExportJson(meta.slotIndex);
            if (!json) {
              statusMsg = 'Could not export slot.';
              await renderSlots();
              return;
            }
            try {
              const blob = new Blob([json], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `pixel-frontier-slot-${meta.slotIndex + 1}.json`;
              a.click();
              URL.revokeObjectURL(url);
              statusMsg = `Downloaded Slot ${meta.slotIndex + 1} backup (.json).`;
            } catch {
              try {
                await navigator.clipboard.writeText(json);
                statusMsg = `Copied Slot ${meta.slotIndex + 1} JSON to clipboard.`;
              } catch {
                importInput.value = json;
                statusMsg = `Slot ${meta.slotIndex + 1} JSON placed in box above for copying.`;
              }
            }
            await renderSlots();
          });
          btns.appendChild(exportBtn);
        }

        if (actions.canSaveCurrent) {
          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'pf-btn-secondary';
          saveBtn.textContent = meta.exists ? 'Overwrite' : 'Save Here';
          saveBtn.addEventListener('click', async () => {
            currentActive = meta.slotIndex;
            await actions.onSaveToSlot(meta.slotIndex);
            statusMsg = `Saved current frontier into Slot ${meta.slotIndex + 1}.`;
            await renderSlots();
          });
          btns.appendChild(saveBtn);
        }

        if (meta.exists) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'pf-btn-secondary';
          delBtn.textContent = pendingDeleteSlot === meta.slotIndex ? 'Confirm Delete' : 'Delete';
          delBtn.addEventListener('click', async () => {
            if (pendingDeleteSlot !== meta.slotIndex) {
              pendingDeleteSlot = meta.slotIndex;
              statusMsg = `Tap "Confirm Delete" again to erase Slot ${meta.slotIndex + 1}.`;
              await renderSlots();
              return;
            }
            pendingDeleteSlot = null;
            await actions.onDeleteSlot(meta.slotIndex);
            statusMsg = `Cleared Slot ${meta.slotIndex + 1}.`;
            await renderSlots();
          });
          btns.appendChild(delBtn);
        }

        slotsEl.appendChild(card);
      }
    };

    importFile.addEventListener('change', async () => {
      const file = importFile.files?.[0];
      if (!file) return;
      importInput.value = await file.text();
      statusMsg = `Loaded "${file.name}". Click Import to restore into Slot ${currentActive + 1}.`;
      statusEl.textContent = statusMsg;
    });

    drawer.querySelector('[data-action="import-json"]')!.addEventListener('click', async () => {
      const raw = importInput.value.trim();
      if (!raw) {
        statusMsg = 'Paste JSON backup or select a .json file first.';
        statusEl.textContent = statusMsg;
        return;
      }
      const res = await actions.onImportJson(currentActive, raw);
      statusMsg = res.ok
        ? `Imported backup into Slot ${currentActive + 1}! Click Load to play.`
        : res.error ?? 'Invalid backup JSON.';
      await renderSlots();
    });

    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) this.closeActiveOverlay();
    });
    drawer.querySelector('[data-action="close"]')!.addEventListener('click', () => this.closeActiveOverlay());

    this.activeOverlay = drawer;
    this.activeOverlayOnClose = onClose ?? null;
    this.root.appendChild(drawer);
    void renderSlots();
  }

  private refreshPWAIndicators(): void {
    this.offlineBanner.classList.toggle('hidden', this.pwa.isOnline);
    this.titleInstallSlot.innerHTML = '';
    if (this.pwa.canPromptInstall) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-btn-secondary';
      btn.textContent = this.pwa.isIOS ? 'Install on iPhone / iPad' : 'Install App for Offline Play';
      btn.addEventListener('click', async () => {
        const res = await this.pwa.promptInstall();
        if (res === 'ios') {
          this.titleInstallSlot.innerHTML = `<div class="pf-ios-hint">Tap Share in Safari, then "Add to Home Screen".</div>`;
        }
      });
      this.titleInstallSlot.appendChild(btn);
    }
  }

  private hashString(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) || 12345;
  }
}

let selfRef: UIManager;

export type { HUD, NotificationUI, TutorialUI };
