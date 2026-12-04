import { ITEM_DEFINITIONS } from '../config/items';
import { RECIPES } from '../config/recipes';
import { CraftingStationKind, PlayerState, RecipeDefinition } from '../core/Types';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';
import { CraftingSystem } from '../systems/CraftingSystem';
import { InventorySystem } from '../systems/InventorySystem';

type StationFilter = 'all' | 'hand' | CraftingStationKind;
type CategoryFilter = 'all' | RecipeDefinition['category'];

const STATION_LABELS: Record<StationFilter, string> = {
  all: 'All Stations',
  hand: 'By Hand',
  campfire: 'Campfire',
  workbench: 'Workbench',
  furnace: 'Furnace',
  anvil: 'Anvil',
  loom: 'Loom',
  carpenter: 'Carpenter',
  windmill: 'Windmill',
};

export class CraftingUI {
  private modal: HTMLElement;
  private listEl: HTMLElement;
  private searchInput: HTMLInputElement;
  private chestToggle: HTMLInputElement;
  private stationBarEl: HTMLElement;
  private filter: CategoryFilter = 'all';
  private stationFilter: StationFilter = 'all';
  private searchQuery = '';
  public pinnedRecipeId: string | null = null;
  private lastPlayer: PlayerState | null = null;

  constructor(
    root: HTMLElement,
    private readonly atlas: PixelSpriteAtlas,
    private readonly craftingSystem: CraftingSystem,
    _inventorySystem: InventorySystem,
    private readonly onClose: () => void,
    private readonly onCrafted: (recipe: RecipeDefinition) => void,
    private readonly onPinChanged?: (recipeId: string | null) => void
  ) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <h2>Frontier Crafting</h2>
          <button type="button" class="pf-btn-close" aria-label="Close Crafting">Close</button>
        </div>
        <div class="pf-craft-toolbar">
          <input type="text" class="pf-input pf-craft-search" data-role="search" placeholder="Search recipes, ingots, hats, cottages..." aria-label="Search recipes" />
          <label class="pf-craft-chest-toggle">
            <input type="checkbox" data-role="chest-toggle" checked />
            <span>Nearby Chests</span>
          </label>
        </div>
        <div class="pf-station-strip" data-role="stations"></div>
        <div class="pf-tabs" data-role="tabs">
          <button type="button" class="pf-tab active" data-cat="all">All</button>
          <button type="button" class="pf-tab" data-cat="tools">Tools</button>
          <button type="button" class="pf-tab" data-cat="clothing">Wear</button>
          <button type="button" class="pf-tab" data-cat="survival">Food</button>
          <button type="button" class="pf-tab" data-cat="farming">Farm</button>
          <button type="button" class="pf-tab" data-cat="structures">Build</button>
          <button type="button" class="pf-tab" data-cat="materials">Mats</button>
        </div>
        <div class="pf-recipe-list" data-role="list"></div>
      </div>
    `;

    this.listEl = this.modal.querySelector('[data-role="list"]')!;
    this.searchInput = this.modal.querySelector('[data-role="search"]')!;
    this.chestToggle = this.modal.querySelector('[data-role="chest-toggle"]')!;
    this.stationBarEl = this.modal.querySelector('[data-role="stations"]')!;

    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.searchInput.addEventListener('input', () => {
      this.searchQuery = this.searchInput.value.trim().toLowerCase();
      if (this.lastPlayer) this.render(this.lastPlayer);
    });

    this.chestToggle.addEventListener('change', () => {
      this.craftingSystem.craftFromNearbyChests = this.chestToggle.checked;
      if (this.lastPlayer) this.render(this.lastPlayer);
    });

    const tabs = this.modal.querySelectorAll('[data-cat]');
    tabs.forEach((t) => {
      t.addEventListener('click', () => {
        tabs.forEach((b) => b.classList.remove('active'));
        t.classList.add('active');
        this.filter = (t.getAttribute('data-cat') as CategoryFilter) ?? 'all';
        if (this.lastPlayer) this.render(this.lastPlayer);
      });
    });

    root.appendChild(this.modal);
  }

  open(player: PlayerState, initialStation?: CraftingStationKind): void {
    this.stationFilter = initialStation ?? 'all';
    this.chestToggle.checked = this.craftingSystem.craftFromNearbyChests;
    this.modal.classList.remove('hidden');
    this.render(player);
  }

  close(): void {
    this.modal.classList.add('hidden');
    this.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  private getRecipeStation(r: RecipeDefinition): StationFilter {
    if (r.station) return r.station;
    if (r.requiresCampfire) return 'campfire';
    if (r.requiresWorkbench) return 'workbench';
    return 'hand';
  }

  render(player: PlayerState): void {
    this.lastPlayer = player;
    if (!this.isOpen) return;

    const nearby = this.craftingSystem.getNearbyStations(player);
    this.stationBarEl.innerHTML = '';
    const stationOrder: StationFilter[] = ['all', 'hand', 'campfire', 'workbench', 'furnace', 'anvil', 'loom', 'carpenter', 'windmill'];
    for (const st of stationOrder) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isNearby = st === 'all' || st === 'hand' || nearby.has(st);
      btn.className = `pf-filter-chip ${this.stationFilter === st ? 'active' : ''} ${isNearby ? 'near' : ''}`;
      btn.textContent = STATION_LABELS[st];
      btn.addEventListener('click', () => {
        this.stationFilter = st;
        this.render(player);
      });
      this.stationBarEl.appendChild(btn);
    }

    this.listEl.innerHTML = '';
    const filtered = RECIPES.filter((r) => {
      if (this.filter !== 'all' && r.category !== this.filter) return false;
      if (this.stationFilter !== 'all' && this.getRecipeStation(r) !== this.stationFilter) return false;
      if (this.searchQuery) {
        const outName = ITEM_DEFINITIONS[r.outputItem].name.toLowerCase();
        if (!outName.includes(this.searchQuery) && !r.description.toLowerCase().includes(this.searchQuery)) {
          return false;
        }
      }
      return true;
    });

    // Sort craftable recipes first
    filtered.sort((a, b) => {
      const ca = this.craftingSystem.checkRecipe(player, a).canCraft ? 0 : 1;
      const cb = this.craftingSystem.checkRecipe(player, b).canCraft ? 0 : 1;
      return ca - cb;
    });

    if (filtered.length === 0) {
      this.listEl.innerHTML = `<div class="pf-empty-detail">No matching recipes found. Clear search or switch station filters.</div>`;
      return;
    }

    for (const recipe of filtered) {
      const check = this.craftingSystem.checkRecipe(player, recipe);
      const outDef = ITEM_DEFINITIONS[recipe.outputItem];
      const iconUrl = this.atlas.getItemIconDataUrl(recipe.outputItem);

      const card = document.createElement('div');
      card.className = `pf-recipe-card ${check.canCraft ? 'craftable' : 'locked'}`;

      const ingHtml = recipe.ingredients
        .map((ing) => {
          const miss = check.missingIngredients.find((m) => m.itemId === ing.itemId);
          const have = miss ? miss.have : ing.count;
          const ok = have >= ing.count;
          const ingName = ITEM_DEFINITIONS[ing.itemId].name;
          return `<span class="pf-ing ${ok ? 'ok' : 'missing'} tabular-nums">${ingName} ${have}/${ing.count}</span>`;
        })
        .join(' · ');

      const stationNote = check.missingStation
        ? `<div class="pf-station-req">Requires nearby ${STATION_LABELS[check.missingStation]}</div>`
        : '';

      card.innerHTML = `
        <div class="pf-recipe-info">
          <img src="${iconUrl}" alt="${outDef.name}" class="pf-recipe-icon" />
          <div>
            <div class="pf-recipe-title">${outDef.name}${recipe.outputCount > 1 ? ` ×${recipe.outputCount}` : ''}</div>
            <div class="pf-recipe-desc">${recipe.description}</div>
            <div class="pf-recipe-ings">${ingHtml}</div>
            ${stationNote}
          </div>
        </div>
      `;

      const rightBtns = document.createElement('div');
      rightBtns.className = 'pf-detail-actions';

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      const isPinned = this.pinnedRecipeId === recipe.id;
      pinBtn.className = `pf-btn-secondary pf-pin-btn ${isPinned ? 'active' : ''}`;
      pinBtn.textContent = isPinned ? 'Pinned' : 'Pin';
      pinBtn.addEventListener('click', () => {
        this.pinnedRecipeId = isPinned ? null : recipe.id;
        this.onPinChanged?.(this.pinnedRecipeId);
        this.render(player);
      });

      const craftBtn = document.createElement('button');
      craftBtn.type = 'button';
      craftBtn.className = 'pf-btn-primary';
      craftBtn.textContent = 'Craft';
      craftBtn.disabled = !check.canCraft;
      craftBtn.addEventListener('click', () => {
        if (this.craftingSystem.craft(player, recipe.id)) {
          this.onCrafted(recipe);
          this.render(player);
        }
      });

      rightBtns.append(pinBtn, craftBtn);
      card.appendChild(rightBtns);
      this.listEl.appendChild(card);
    }
  }
}
