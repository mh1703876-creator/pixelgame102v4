import { ITEM_DEFINITIONS } from '../config/items';
import { ItemId, PlayerState, WorldStructure } from '../core/Types';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';
import { CampfireSystem } from '../systems/CampfireSystem';
import { InventorySystem } from '../systems/InventorySystem';

export class CampfireUI {
  private modal: HTMLElement;
  private statusEl: HTMLElement;
  private fuelFillEl: HTMLElement;
  private fuelTextEl: HTMLElement;
  private toggleBtn: HTMLButtonElement;
  private slotsWrap: HTMLElement;
  private ingredientsWrap: HTMLElement;

  private activeCampfire: WorldStructure | null = null;
  private currentPlayer: PlayerState | null = null;

  constructor(
    root: HTMLElement,
    private readonly atlas: PixelSpriteAtlas,
    private readonly campfireSystem: CampfireSystem,
    private readonly inventorySystem: InventorySystem,
    private readonly onClose: () => void,
    private readonly onChanged: () => void
  ) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <h2>Campfire Hearth</h2>
          <button type="button" class="pf-btn-close" aria-label="Close Campfire">Close</button>
        </div>
        <div class="pf-campfire-status" data-role="status"></div>
        <div class="pf-fuel-box">
          <div class="pf-fuel-row">
            <span>Fire Fuel</span>
            <span class="tabular-nums" data-role="fuel-text">0 / 120</span>
          </div>
          <div class="pf-bar-track pf-fuel-track"><div class="pf-bar-fill pf-bar-hunger" data-role="fuel-fill"></div></div>
          <div class="pf-fuel-actions">
            <button type="button" class="pf-btn-primary" data-action="toggle">Extinguish</button>
            <button type="button" class="pf-btn-secondary" data-action="add-log">+1 Wood Log (+45)</button>
            <button type="button" class="pf-btn-secondary" data-action="add-stick">+1 Stick (+18)</button>
          </div>
        </div>
        <div class="pf-section-sub">Cooking Slots (Tap finished food to collect)</div>
        <div class="pf-cook-slots" data-role="cook-slots"></div>
        <div class="pf-section-sub">Raw Ingredients in Backpack</div>
        <div class="pf-cook-ingredients" data-role="cook-ingredients"></div>
      </div>
    `;

    this.statusEl = this.modal.querySelector('[data-role="status"]')!;
    this.fuelFillEl = this.modal.querySelector('[data-role="fuel-fill"]')!;
    this.fuelTextEl = this.modal.querySelector('[data-role="fuel-text"]')!;
    this.toggleBtn = this.modal.querySelector('[data-action="toggle"]')!;
    this.slotsWrap = this.modal.querySelector('[data-role="cook-slots"]')!;
    this.ingredientsWrap = this.modal.querySelector('[data-role="cook-ingredients"]')!;

    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.toggleBtn.addEventListener('click', () => {
      if (!this.activeCampfire) return;
      this.campfireSystem.toggleLit(this.activeCampfire);
      this.refresh();
      this.onChanged();
    });

    this.modal.querySelector('[data-action="add-log"]')!.addEventListener('click', () => {
      if (!this.activeCampfire || !this.currentPlayer) return;
      if (this.campfireSystem.refuel(this.currentPlayer, this.activeCampfire, 'wood_log')) {
        this.refresh();
        this.onChanged();
      }
    });

    this.modal.querySelector('[data-action="add-stick"]')!.addEventListener('click', () => {
      if (!this.activeCampfire || !this.currentPlayer) return;
      if (this.campfireSystem.refuel(this.currentPlayer, this.activeCampfire, 'stick')) {
        this.refresh();
        this.onChanged();
      }
    });

    root.appendChild(this.modal);
  }

  open(player: PlayerState, campfire: WorldStructure): void {
    this.currentPlayer = player;
    this.activeCampfire = campfire;
    this.campfireSystem.ensureSlots(campfire);
    this.modal.classList.remove('hidden');
    this.refresh();
  }

  close(): void {
    this.activeCampfire = null;
    this.modal.classList.add('hidden');
    this.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  refresh(): void {
    if (!this.isOpen || !this.activeCampfire || !this.currentPlayer) return;
    const cf = this.activeCampfire;
    const player = this.currentPlayer;
    const sheltered = this.campfireSystem.isCampfireSheltered(cf);

    this.statusEl.innerHTML = `
      <span class="pf-badge ${cf.isActive ? 'ok' : ''}">${cf.isActive ? 'Fire Burning' : 'Extinguished'}</span>
      <span class="pf-badge ${sheltered ? 'ok' : ''}">${sheltered ? 'Sheltered from Rain' : 'Open Sky'}</span>
    `;

    const pct = Math.max(0, Math.min(100, Math.round((cf.fuel / cf.maxFuel) * 100)));
    this.fuelFillEl.style.width = `${pct}%`;
    this.fuelTextEl.textContent = `${Math.ceil(cf.fuel)} / ${cf.maxFuel}`;
    this.toggleBtn.textContent = cf.isActive ? 'Extinguish' : 'Light Fire';
    this.toggleBtn.disabled = !cf.isActive && cf.fuel <= 0;

    // Render 2 cooking slots
    this.slotsWrap.innerHTML = '';
    const slots = this.campfireSystem.ensureSlots(cf);
    slots.forEach((slot, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pf-cook-slot-card';
      if (slot.outputItem) {
        const def = ITEM_DEFINITIONS[slot.outputItem];
        card.classList.add('ready');
        card.innerHTML = `
          <img src="${this.atlas.getItemIconDataUrl(slot.outputItem)}" alt="${def.name}" class="pf-recipe-icon" />
          <div class="pf-cook-slot-info">
            <strong>${def.name} Ready</strong>
            <span>Tap to collect</span>
          </div>
        `;
      } else if (slot.inputItem) {
        const def = ITEM_DEFINITIONS[slot.inputItem];
        const progressPct = Math.round((slot.progress / Math.max(1, slot.duration)) * 100);
        card.innerHTML = `
          <img src="${this.atlas.getItemIconDataUrl(slot.inputItem)}" alt="${def.name}" class="pf-recipe-icon" />
          <div class="pf-cook-slot-info">
            <strong>Cooking ${def.name}</strong>
            <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-warmth" style="width:${progressPct}%"></div></div>
          </div>
        `;
      } else {
        card.innerHTML = `
          <div class="pf-cook-slot-info">
            <strong>Empty Slot ${idx + 1}</strong>
            <span>Tap a raw food below</span>
          </div>
        `;
      }
      card.addEventListener('click', () => {
        if (this.campfireSystem.collectCookingSlot(player, cf, idx)) {
          this.refresh();
          this.onChanged();
        }
      });
      this.slotsWrap.appendChild(card);
    });

    // Render cookable foods in player inventory
    this.ingredientsWrap.innerHTML = '';
    const cookableIds = (Object.keys(ITEM_DEFINITIONS) as ItemId[]).filter(
      (id) => Boolean(ITEM_DEFINITIONS[id].cookOutputItem)
    );
    let any = false;
    for (const id of cookableIds) {
      const count = this.inventorySystem.getItemCount(player.inventory, id);
      if (count <= 0) continue;
      any = true;
      const def = ITEM_DEFINITIONS[id];
      const outDef = def.cookOutputItem ? ITEM_DEFINITIONS[def.cookOutputItem] : null;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pf-cook-chip';
      chip.innerHTML = `
        <img src="${this.atlas.getItemIconDataUrl(id)}" alt="${def.name}" class="pf-slot-icon" />
        <span>${def.name} (×${count}) → ${outDef?.name ?? ''}</span>
      `;
      chip.addEventListener('click', () => {
        const emptyIdx = slots.findIndex((s) => !s.inputItem && !s.outputItem);
        if (emptyIdx >= 0 && this.campfireSystem.addCookIngredient(player, cf, emptyIdx, id)) {
          this.refresh();
          this.onChanged();
        }
      });
      this.ingredientsWrap.appendChild(chip);
    }
    if (!any) {
      this.ingredientsWrap.innerHTML = `<div class="pf-empty-detail">Gather Berries, Apples, Eggs, Fish, or Meat to cook here.</div>`;
    }
  }
}
