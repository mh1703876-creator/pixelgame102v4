import { ITEM_DEFINITIONS } from '../config/items';
import { EquipSlotKind, InventorySlot, ItemCategory, ItemId, PlayerState, WorldStructure } from '../core/Types';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';
import { BuildingSystem } from '../systems/BuildingSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { getClothingInsulation } from '../systems/SurvivalSystem';
import { pixelSvg } from './PixelIcons';

type DragSource = { container: 'player' | 'chest'; idx: number };
type BagFilter = 'all' | 'tool' | 'clothing' | 'food' | 'structure' | 'material';

const EQUIP_SLOTS: { key: EquipSlotKind; label: string }[] = [
  { key: 'head', label: 'Head' },
  { key: 'torso', label: 'Body' },
  { key: 'legs', label: 'Legs' },
  { key: 'back', label: 'Pack' },
  { key: 'accessory', label: 'Charm' },
];

export class InventoryUI {
  private modal: HTMLElement;
  private handGridEl: HTMLElement;
  private bagGridEl: HTMLElement;
  private equipGridEl: HTMLElement;
  private equipStatsEl: HTMLElement;
  private previewCanvas: HTMLCanvasElement;
  private bagTitleEl: HTMLElement;
  private capacityEl: HTMLElement;
  private coinsEl: HTMLElement;
  private chestSection: HTMLElement;
  private chestGridEl: HTMLElement;
  private detailEl: HTMLElement;

  private selectedContainer: 'player' | 'chest' = 'player';
  private selectedSlot = 0;
  private bagFilter: BagFilter = 'all';
  private activeChest: WorldStructure | null = null;
  private currentPlayer: PlayerState | null = null;

  private dragSource: DragSource | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private isDragging = false;
  private dragGhost: HTMLImageElement | null = null;

  constructor(
    root: HTMLElement,
    private readonly atlas: PixelSpriteAtlas,
    private readonly inventorySystem: InventorySystem,
    private readonly buildingSystem: BuildingSystem,
    private readonly onDropOnGround: (itemId: ItemId, count: number, meta?: { durability?: number; charges?: number }) => void,
    private readonly onClose: () => void,
    private readonly onChanged: () => void
  ) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <div>
            <h2>Backpack, Gear & Wardrobe</h2>
            <div class="pf-inv-sub">
              <span data-role="capacity" class="tabular-nums">0/24</span> ·
              <span data-role="coins" class="pf-coin-inline tabular-nums"></span>
            </div>
          </div>
          <div class="pf-detail-actions">
            <button type="button" class="pf-btn-secondary" data-action="sort" title="Sort Backpack">${pixelSvg('sort', 15)} Sort</button>
            <button type="button" class="pf-btn-close" aria-label="Close Inventory">Close</button>
          </div>
        </div>
        <div class="pf-inv-body">
          <div class="pf-equip-strip">
            <div class="pf-equip-preview-box">
              <canvas width="78" height="84" class="pf-equip-canvas"></canvas>
              <div class="pf-equip-stats tabular-nums" data-role="equip-stats"></div>
            </div>
            <div class="pf-equip-slots-wrap">
              <div class="pf-section-sub">Equipped Clothing & Backpacks (Tap to unequip)</div>
              <div class="pf-equip-grid" data-role="equip-grid"></div>
            </div>
          </div>

          <div class="pf-inv-grids">
            <div class="pf-section-sub">Quick Hand Slots (1-8) — Drag or tap to arrange</div>
            <div class="pf-inv-grid pf-inv-grid-8" data-role="hand-grid"></div>
            <div class="pf-bag-header-row">
              <div class="pf-section-sub" data-role="bag-title">Backpack Storage</div>
              <div class="pf-bag-filters" data-role="bag-filters">
                <button type="button" class="pf-filter-chip active" data-filter="all">All</button>
                <button type="button" class="pf-filter-chip" data-filter="tool">Tools</button>
                <button type="button" class="pf-filter-chip" data-filter="clothing">Wear</button>
                <button type="button" class="pf-filter-chip" data-filter="food">Food</button>
                <button type="button" class="pf-filter-chip" data-filter="structure">Build</button>
                <button type="button" class="pf-filter-chip" data-filter="material">Mats</button>
              </div>
            </div>
            <div class="pf-inv-grid pf-inv-grid-8" data-role="bag-grid"></div>
            <div class="pf-chest-section hidden" data-role="chest-section">
              <div class="pf-bag-header-row">
                <div class="pf-section-sub" data-role="chest-title">Storage Chest</div>
                <div class="pf-detail-actions">
                  <button type="button" class="pf-filter-chip" data-action="loot-all">Loot All</button>
                  <button type="button" class="pf-filter-chip" data-action="deposit-match">Deposit Matching</button>
                </div>
              </div>
              <div class="pf-inv-grid pf-inv-grid-8" data-role="chest-grid"></div>
            </div>
          </div>
          <div class="pf-inv-detail" data-role="detail"></div>
        </div>
      </div>
    `;

    this.handGridEl = this.modal.querySelector('[data-role="hand-grid"]')!;
    this.bagGridEl = this.modal.querySelector('[data-role="bag-grid"]')!;
    this.equipGridEl = this.modal.querySelector('[data-role="equip-grid"]')!;
    this.equipStatsEl = this.modal.querySelector('[data-role="equip-stats"]')!;
    this.previewCanvas = this.modal.querySelector('.pf-equip-canvas')!;
    this.bagTitleEl = this.modal.querySelector('[data-role="bag-title"]')!;
    this.capacityEl = this.modal.querySelector('[data-role="capacity"]')!;
    this.coinsEl = this.modal.querySelector('[data-role="coins"]')!;
    this.chestSection = this.modal.querySelector('[data-role="chest-section"]')!;
    this.chestGridEl = this.modal.querySelector('[data-role="chest-grid"]')!;
    this.detailEl = this.modal.querySelector('[data-role="detail"]')!;

    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.querySelector('[data-action="sort"]')!.addEventListener('click', () => {
      if (!this.currentPlayer) return;
      this.inventorySystem.sortBackpack(this.currentPlayer.inventory);
      this.onChanged();
      this.render(this.currentPlayer);
    });

    this.modal.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.bagFilter = (btn.dataset.filter as BagFilter) ?? 'all';
        this.modal.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        if (this.currentPlayer) this.render(this.currentPlayer);
      });
    });

    this.modal.querySelector('[data-action="loot-all"]')?.addEventListener('click', () => {
      const chestSlots = this.getChestSlots();
      if (!this.currentPlayer || !chestSlots) return;
      this.inventorySystem.lootAllFromChest(this.currentPlayer.inventory, chestSlots);
      this.inventorySystem.syncEquippedTool(this.currentPlayer);
      this.onChanged();
      this.render(this.currentPlayer);
    });

    this.modal.querySelector('[data-action="deposit-match"]')?.addEventListener('click', () => {
      const chestSlots = this.getChestSlots();
      if (!this.currentPlayer || !chestSlots) return;
      this.inventorySystem.depositMatchingToChest(this.currentPlayer.inventory, chestSlots);
      this.inventorySystem.syncEquippedTool(this.currentPlayer);
      this.onChanged();
      this.render(this.currentPlayer);
    });

    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    window.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    window.addEventListener('pointerup', (e) => this.handlePointerUp(e));
    window.addEventListener('pointercancel', () => this.cancelDrag());

    root.appendChild(this.modal);
  }

  open(player: PlayerState, chest: WorldStructure | null = null): void {
    this.currentPlayer = player;
    this.activeChest = chest;
    this.selectedContainer = 'player';
    this.selectedSlot = player.inventory.selectedHotbarIndex;
    this.inventorySystem.syncBackpackCapacity(player);
    this.modal.classList.remove('hidden');
    this.render(player);
  }

  close(): void {
    this.cancelDrag();
    this.activeChest = null;
    this.modal.classList.add('hidden');
    this.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  private getChestSlots(): InventorySlot[] | null {
    if (!this.activeChest) return null;
    if ((this.activeChest.kind === 'tent' || this.activeChest.kind === 'cottage') && this.activeChest.tentInterior) {
      return this.activeChest.tentInterior.storage;
    }
    return this.activeChest.storage ?? null;
  }

  private matchesBagFilter(itemId: ItemId | null): boolean {
    if (this.bagFilter === 'all' || !itemId) return true;
    const cat: ItemCategory = ITEM_DEFINITIONS[itemId].category;
    if (this.bagFilter === 'material') return cat === 'material' || cat === 'resource';
    if (this.bagFilter === 'tool') return cat === 'tool' || cat === 'utility';
    return cat === this.bagFilter;
  }

  render(player: PlayerState): void {
    if (!this.isOpen) return;
    this.currentPlayer = player;

    const bagUsed = this.inventorySystem.getUsedSlotCount(player.inventory, player.inventory.hotbarSize);
    const bagTotal = player.inventory.capacity - player.inventory.hotbarSize;
    this.capacityEl.textContent = `Backpack: ${bagUsed}/${bagTotal}`;
    this.bagTitleEl.textContent = `Backpack Storage (${bagTotal} Slots)`;
    this.coinsEl.innerHTML = `${pixelSvg('coin', 12)} <span>${player.coins}</span>`;

    // Render Paper-Doll preview + equipment slots
    const pCtx = this.previewCanvas.getContext('2d');
    if (pCtx) {
      pCtx.imageSmoothingEnabled = false;
      pCtx.clearRect(0, 0, this.previewCanvas.width, this.previewCanvas.height);
      this.atlas.drawPlayer(
        pCtx,
        39,
        66,
        2.5,
        'S',
        'idle',
        0,
        player.equippedTool,
        { x: 0, y: 2 },
        player.appearance,
        player.equipment,
        false,
        false
      );
    }

    const ins = getClothingInsulation(player);
    let speedPct = 0;
    for (const eq of [player.equipment.head, player.equipment.torso, player.equipment.legs, player.equipment.back, player.equipment.accessory]) {
      if (eq?.itemId) speedPct += (ITEM_DEFINITIONS[eq.itemId].speedBonus ?? 0) * 100;
    }
    this.equipStatsEl.innerHTML =
      `Cold ${Math.round(ins.coldResist * 100)}% · Heat ${Math.round(ins.heatResist * 100)}%<br>` +
      `Rain ${Math.round(ins.rainProtect * 100)}% · Speed +${Math.round(speedPct)}%`;

    this.equipGridEl.innerHTML = '';
    for (const { key, label } of EQUIP_SLOTS) {
      const eq = player.equipment?.[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pf-equip-slot ${eq?.itemId ? 'filled' : ''}`;
      if (eq?.itemId) {
        const def = ITEM_DEFINITIONS[eq.itemId];
        btn.title = `${def.name} — Tap to unequip`;
        btn.innerHTML = `
          <span class="pf-slot-num">${label}</span>
          <img src="${this.atlas.getItemIconDataUrl(eq.itemId)}" alt="${def.name}" class="pf-slot-icon" />
          ${eq.tintHex ? `<span class="pf-tint-dot" style="background:${eq.tintHex}"></span>` : ''}
        `;
        btn.addEventListener('click', () => {
          this.inventorySystem.unequipSlot(player, key);
          this.onChanged();
          this.render(player);
        });
      } else {
        btn.innerHTML = `<span class="pf-slot-num">${label}</span><span class="pf-equip-empty">—</span>`;
      }
      this.equipGridEl.appendChild(btn);
    }

    // Hand & Backpack grids
    this.handGridEl.innerHTML = '';
    this.bagGridEl.innerHTML = '';

    player.inventory.slots.forEach((slot, idx) => {
      const isHand = idx < player.inventory.hotbarSize;
      const btn = this.makeSlotButton(slot, isHand ? `${idx + 1}` : '', 'player', idx);
      if (this.selectedContainer === 'player' && idx === this.selectedSlot) {
        btn.classList.add('selected');
      }
      if (!isHand && !this.matchesBagFilter(slot.itemId)) {
        btn.classList.add('dimmed');
      }
      if (isHand) {
        this.handGridEl.appendChild(btn);
      } else {
        this.bagGridEl.appendChild(btn);
      }
    });

    const chestSlots = this.getChestSlots();
    if (chestSlots) {
      this.chestSection.classList.remove('hidden');
      this.modal.querySelector('[data-role="chest-title"]')!.textContent =
        this.activeChest?.kind === 'cottage'
          ? 'Cottage Storage Trunk'
          : this.activeChest?.kind === 'tent'
            ? 'Tent Storage Trunk'
            : 'Storage Chest';
      this.chestGridEl.innerHTML = '';
      chestSlots.forEach((slot, cIdx) => {
        const btn = this.makeSlotButton(slot, '', 'chest', cIdx);
        if (this.selectedContainer === 'chest' && cIdx === this.selectedSlot) {
          btn.classList.add('selected');
        }
        this.chestGridEl.appendChild(btn);
      });
    } else {
      this.chestSection.classList.add('hidden');
    }

    this.renderDetail(player);
  }

  private makeSlotButton(
    slot: InventorySlot,
    cornerLabel: string,
    container: 'player' | 'chest',
    idx: number
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pf-inv-slot ${slot.locked ? 'locked' : ''}`;
    btn.dataset.container = container;
    btn.dataset.idx = String(idx);

    if (!slot.itemId) {
      btn.innerHTML = cornerLabel ? `<span class="pf-slot-num">${cornerLabel}</span>` : '';
    } else {
      const def = ITEM_DEFINITIONS[slot.itemId];
      const iconUrl = this.atlas.getItemIconDataUrl(slot.itemId);
      const badge =
        slot.count > 1
          ? `<span class="pf-slot-count tabular-nums">${slot.count}</span>`
          : slot.charges !== undefined
            ? `<span class="pf-slot-count tabular-nums">${slot.charges}/3</span>`
            : slot.durability !== undefined && slot.maxDurability
              ? `<span class="pf-durability"><span style="width:${Math.round((slot.durability / slot.maxDurability) * 100)}%"></span></span>`
              : '';
      const lockBadge = slot.locked ? `<span class="pf-slot-lock">${pixelSvg('lock', 9)}</span>` : '';
      btn.innerHTML = `
        ${cornerLabel ? `<span class="pf-slot-num">${cornerLabel}</span>` : ''}
        ${lockBadge}
        <img src="${iconUrl}" alt="${def.name}" class="pf-slot-icon" draggable="false" />
        ${badge}
      `;
    }

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!slot.itemId) return;
      this.dragSource = { container, idx };
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.isDragging = false;
    });

    btn.addEventListener('click', (e) => {
      if (this.isDragging || !this.currentPlayer) return;
      this.handleSlotTap(this.currentPlayer, container, idx, e.shiftKey);
    });

    return btn;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragSource || !this.currentPlayer || !this.isOpen) return;
    const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    if (!this.isDragging && dist > 8) {
      const srcSlot = this.getSlot(this.currentPlayer, this.dragSource.container, this.dragSource.idx);
      if (!srcSlot?.itemId) {
        this.cancelDrag();
        return;
      }
      this.isDragging = true;
      const ghost = document.createElement('img');
      ghost.src = this.atlas.getItemIconDataUrl(srcSlot.itemId);
      ghost.className = 'pf-drag-ghost';
      document.body.appendChild(ghost);
      this.dragGhost = ghost;
    }

    if (this.isDragging && this.dragGhost) {
      this.dragGhost.style.left = `${e.clientX - 18}px`;
      this.dragGhost.style.top = `${e.clientY - 18}px`;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.dragSource || !this.currentPlayer || !this.isOpen) return;
    const wasDragging = this.isDragging;
    const src = this.dragSource;
    this.cancelDrag();

    if (!wasDragging) return;

    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.pf-inv-slot');
    if (!el || !el.dataset.container || el.dataset.idx === undefined) return;
    const dstContainer = el.dataset.container as 'player' | 'chest';
    const dstIdx = parseInt(el.dataset.idx, 10);

    const player = this.currentPlayer;
    const chestSlots = this.getChestSlots();

    if (src.container === 'player' && dstContainer === 'player') {
      this.inventorySystem.swapSlots(player.inventory, src.idx, dstIdx);
      this.inventorySystem.syncEquippedTool(player);
    } else if (src.container === 'player' && dstContainer === 'chest' && chestSlots) {
      this.inventorySystem.transferBetweenSlots(player.inventory.slots, src.idx, chestSlots, dstIdx);
      this.inventorySystem.syncEquippedTool(player);
    } else if (src.container === 'chest' && dstContainer === 'player' && chestSlots) {
      this.inventorySystem.transferBetweenSlots(chestSlots, src.idx, player.inventory.slots, dstIdx);
      this.inventorySystem.syncEquippedTool(player);
    } else if (src.container === 'chest' && dstContainer === 'chest' && chestSlots) {
      this.inventorySystem.transferBetweenSlots(chestSlots, src.idx, chestSlots, dstIdx);
    }

    this.selectedContainer = dstContainer;
    this.selectedSlot = dstIdx;
    this.onChanged();
    this.render(player);
  }

  private cancelDrag(): void {
    this.dragSource = null;
    this.isDragging = false;
    if (this.dragGhost) {
      this.dragGhost.remove();
      this.dragGhost = null;
    }
  }

  private getSlot(player: PlayerState, container: 'player' | 'chest', idx: number): InventorySlot | undefined {
    if (container === 'player') return player.inventory.slots[idx];
    return this.getChestSlots()?.[idx];
  }

  private handleSlotTap(player: PlayerState, container: 'player' | 'chest', idx: number, shiftKey = false): void {
    const chestSlots = this.getChestSlots();
    if (container === 'player' && chestSlots) {
      const slot = player.inventory.slots[idx];
      if (slot?.itemId) {
        const sameIdx = chestSlots.findIndex(
          (s) => s.itemId === slot.itemId && s.count < ITEM_DEFINITIONS[slot.itemId!].maxStack
        );
        const emptyIdx = chestSlots.findIndex((s) => s.itemId === null);
        const targetIdx = sameIdx >= 0 ? sameIdx : emptyIdx;
        if (targetIdx >= 0) {
          this.inventorySystem.transferBetweenSlots(player.inventory.slots, idx, chestSlots, targetIdx);
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
          return;
        }
      }
    } else if (container === 'chest' && chestSlots) {
      const slot = chestSlots[idx];
      if (slot?.itemId) {
        const sameIdx = player.inventory.slots.findIndex(
          (s) => s.itemId === slot.itemId && s.count < ITEM_DEFINITIONS[slot.itemId!].maxStack
        );
        const emptyIdx = player.inventory.slots.findIndex((s) => s.itemId === null);
        const targetIdx = sameIdx >= 0 ? sameIdx : emptyIdx;
        if (targetIdx >= 0) {
          this.inventorySystem.transferBetweenSlots(chestSlots, idx, player.inventory.slots, targetIdx);
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
          return;
        }
      }
    } else if (shiftKey && container === 'player') {
      if (idx < player.inventory.hotbarSize) {
        const freeBag = player.inventory.slots.findIndex((s, i) => i >= player.inventory.hotbarSize && s.itemId === null);
        if (freeBag >= 0) {
          this.inventorySystem.swapSlots(player.inventory, idx, freeBag);
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
          return;
        }
      } else {
        const freeHand = player.inventory.slots.findIndex((s, i) => i < player.inventory.hotbarSize && s.itemId === null);
        if (freeHand >= 0) {
          this.inventorySystem.swapSlots(player.inventory, idx, freeHand);
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
          return;
        }
      }
    }

    this.selectedContainer = container;
    this.selectedSlot = idx;
    if (container === 'player' && idx < player.inventory.hotbarSize) {
      this.inventorySystem.selectHotbar(player, idx);
    }
    this.render(player);
  }

  private renderDetail(player: PlayerState): void {
    const slot = this.getSlot(player, this.selectedContainer, this.selectedSlot);
    if (!slot || !slot.itemId) {
      this.detailEl.innerHTML = `<div class="pf-empty-detail">Tap or drag items to equip wearables, dye outfits, split stacks, or transfer to chests.</div>`;
      return;
    }

    const def = ITEM_DEFINITIONS[slot.itemId];
    const iconUrl = this.atlas.getItemIconDataUrl(slot.itemId);
    let metaLine = `Stack: ${slot.count} / ${def.maxStack}`;
    if (slot.charges !== undefined) metaLine = `Water Charges: ${slot.charges} / 3`;
    else if (slot.durability !== undefined) metaLine = `Durability: ${Math.ceil(slot.durability)} / ${slot.maxDurability}`;

    this.detailEl.innerHTML = `
      <div class="pf-detail-head">
        <img src="${iconUrl}" alt="${def.name}" class="pf-detail-icon" />
        <div>
          <div class="pf-detail-name">${def.name}${slot.locked ? ' (Locked)' : ''}</div>
          <div class="pf-detail-meta tabular-nums">${metaLine}</div>
        </div>
      </div>
      <p class="pf-detail-desc">${def.description}</p>
      <div class="pf-detail-actions" data-role="actions"></div>
    `;

    const actions = this.detailEl.querySelector('[data-role="actions"]')!;

    if (this.selectedContainer === 'player') {
      if (def.equipSlot) {
        const wearBtn = document.createElement('button');
        wearBtn.type = 'button';
        wearBtn.className = 'pf-btn-primary';
        wearBtn.textContent = `Equip (${def.equipSlot})`;
        wearBtn.addEventListener('click', () => {
          this.inventorySystem.equipItemFromSlot(player, this.selectedSlot);
          this.onChanged();
          this.render(player);
        });
        actions.appendChild(wearBtn);
      }

      if (def.dyeColorHex) {
        for (const eqKey of ['torso', 'head', 'legs', 'back'] as const) {
          const equipped = player.equipment?.[eqKey];
          if (!equipped?.itemId) continue;
          const dyeBtn = document.createElement('button');
          dyeBtn.type = 'button';
          dyeBtn.className = 'pf-btn-primary';
          dyeBtn.textContent = `Dye ${ITEM_DEFINITIONS[equipped.itemId].name}`;
          dyeBtn.addEventListener('click', () => {
            this.inventorySystem.applyDyeToEquipmentOrSlot(player, this.selectedSlot, eqKey);
            this.onChanged();
            this.render(player);
          });
          actions.appendChild(dyeBtn);
        }
      }

      if (def.hungerRestore || def.thirstRestore || def.sleepRestore || def.id === 'water_container' || def.buff) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'pf-btn-primary';
        useBtn.textContent = def.thirstRestore && !def.hungerRestore ? 'Drink' : 'Consume';
        useBtn.addEventListener('click', () => {
          this.inventorySystem.useSlotItem(player, this.selectedSlot);
          this.onChanged();
          this.render(player);
        });
        actions.appendChild(useBtn);
      }

      if (this.buildingSystem.isBuildableItem(slot.itemId)) {
        const buildBtn = document.createElement('button');
        buildBtn.type = 'button';
        buildBtn.className = 'pf-btn-primary';
        buildBtn.textContent = 'Place in World';
        buildBtn.addEventListener('click', () => {
          const id = slot.itemId!;
          this.close();
          this.buildingSystem.enterBuildMode(player, id);
        });
        actions.appendChild(buildBtn);
      }

      if (this.selectedSlot >= player.inventory.hotbarSize) {
        const equipBtn = document.createElement('button');
        equipBtn.type = 'button';
        equipBtn.className = 'pf-btn-secondary';
        equipBtn.textContent = 'Move to Hand';
        equipBtn.addEventListener('click', () => {
          const freeHand = player.inventory.slots.findIndex((s, i) => i < player.inventory.hotbarSize && s.itemId === null);
          const dst = freeHand >= 0 ? freeHand : player.inventory.selectedHotbarIndex;
          this.inventorySystem.swapSlots(player.inventory, this.selectedSlot, dst);
          this.selectedSlot = dst;
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
        });
        actions.appendChild(equipBtn);
      } else {
        const bagBtn = document.createElement('button');
        bagBtn.type = 'button';
        bagBtn.className = 'pf-btn-secondary';
        bagBtn.textContent = 'Move to Backpack';
        bagBtn.addEventListener('click', () => {
          const freeBag = player.inventory.slots.findIndex((s, i) => i >= player.inventory.hotbarSize && s.itemId === null);
          if (freeBag >= 0) {
            this.inventorySystem.swapSlots(player.inventory, this.selectedSlot, freeBag);
            this.selectedSlot = freeBag;
            this.inventorySystem.syncEquippedTool(player);
            this.onChanged();
            this.render(player);
          }
        });
        actions.appendChild(bagBtn);
      }

      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'pf-btn-secondary';
      lockBtn.textContent = slot.locked ? 'Unlock Slot' : 'Lock Slot';
      lockBtn.addEventListener('click', () => {
        this.inventorySystem.toggleSlotLock(player.inventory, this.selectedSlot);
        this.onChanged();
        this.render(player);
      });
      actions.appendChild(lockBtn);

      if (slot.count >= 2) {
        const splitBtn = document.createElement('button');
        splitBtn.type = 'button';
        splitBtn.className = 'pf-btn-secondary';
        splitBtn.textContent = 'Split';
        splitBtn.addEventListener('click', () => {
          if (this.inventorySystem.splitStack(player.inventory, this.selectedSlot)) {
            this.onChanged();
            this.render(player);
          }
        });
        actions.appendChild(splitBtn);
      }

      const dropBtn = document.createElement('button');
      dropBtn.type = 'button';
      dropBtn.className = 'pf-btn-secondary';
      dropBtn.textContent = 'Drop 1';
      dropBtn.addEventListener('click', () => {
        const itemId = slot.itemId!;
        const meta = { durability: slot.durability, charges: slot.charges };
        if (this.inventorySystem.consumeFromSlot(player.inventory, this.selectedSlot, 1)) {
          this.onDropOnGround(itemId, 1, meta);
          this.inventorySystem.syncEquippedTool(player);
          this.onChanged();
          this.render(player);
        }
      });
      actions.appendChild(dropBtn);
    }
  }
}
