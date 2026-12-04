import { ITEM_DEFINITIONS } from '../config/items';
import { ItemId, PlayerState, VillagerEntity, WeatherData } from '../core/Types';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';
import { InventorySystem } from '../systems/InventorySystem';
import { VillagerSystem } from '../systems/VillagerSystem';
import { pixelSvg } from './PixelIcons';

const PROFESSION_LABELS: Record<VillagerEntity['profession'], string> = {
  general_trader: 'General Outfitter',
  farmer: 'Seed & Harvest Farmer',
  wood_trader: 'Timber & Toolsmith',
  food_trader: 'Camp Kitchen Cook',
  tailor: 'Master Tailor & Weaver',
  blacksmith: 'Master Blacksmith',
};

export class TradeUI {
  private modal: HTMLElement;
  private titleEl: HTMLElement;
  private coinBadgeEl: HTMLElement;
  private speechEl: HTMLElement;
  private listEl: HTMLElement;
  private msgEl: HTMLElement;

  private tab: 'buy' | 'sell' = 'buy';
  private activeVillager: VillagerEntity | null = null;
  private currentPlayer: PlayerState | null = null;
  private worldTime = 0.25;
  private weather: WeatherData | null = null;

  constructor(
    root: HTMLElement,
    private readonly atlas: PixelSpriteAtlas,
    private readonly villagerSystem: VillagerSystem,
    private readonly inventorySystem: InventorySystem,
    private readonly onClose: () => void,
    private readonly onChanged: () => void
  ) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <div>
            <h2 data-role="title">Villager</h2>
            <div class="pf-trade-sub" data-role="subtitle"></div>
          </div>
          <div class="pf-trade-right">
            <span class="pf-coin-pill tabular-nums" data-role="coins"></span>
            <button type="button" class="pf-btn-close" aria-label="Close Trade">Close</button>
          </div>
        </div>
        <div class="pf-speech-bubble" data-role="speech"></div>
        <div class="pf-tabs">
          <button type="button" class="pf-tab active" data-tab="buy">Buy Goods</button>
          <button type="button" class="pf-tab" data-tab="sell">Sell Items</button>
        </div>
        <div class="pf-trade-msg" data-role="msg"></div>
        <div class="pf-recipe-list" data-role="list"></div>
      </div>
    `;

    this.titleEl = this.modal.querySelector('[data-role="title"]')!;
    this.coinBadgeEl = this.modal.querySelector('[data-role="coins"]')!;
    this.speechEl = this.modal.querySelector('[data-role="speech"]')!;
    this.listEl = this.modal.querySelector('[data-role="list"]')!;
    this.msgEl = this.modal.querySelector('[data-role="msg"]')!;

    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.modal.querySelectorAll<HTMLButtonElement>('.pf-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tab = btn.dataset.tab as 'buy' | 'sell';
        this.modal.querySelectorAll('.pf-tab').forEach((b) => b.classList.toggle('active', b === btn));
        this.render();
      });
    });

    root.appendChild(this.modal);
  }

  open(player: PlayerState, villager: VillagerEntity, worldTime: number, weather: WeatherData): void {
    this.currentPlayer = player;
    this.activeVillager = villager;
    this.worldTime = worldTime;
    this.weather = weather;
    this.msgEl.textContent = '';
    this.modal.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.activeVillager = null;
    this.modal.classList.add('hidden');
    this.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  render(): void {
    if (!this.isOpen || !this.activeVillager || !this.currentPlayer || !this.weather) return;
    const npc = this.activeVillager;
    const player = this.currentPlayer;

    this.titleEl.textContent = npc.name;
    this.modal.querySelector('[data-role="subtitle"]')!.textContent = PROFESSION_LABELS[npc.profession];
    this.coinBadgeEl.innerHTML = `${pixelSvg('coin', 14)} <span>${player.coins}</span>`;
    this.speechEl.textContent = this.villagerSystem.getGreeting(npc, this.worldTime, this.weather);

    this.listEl.innerHTML = '';

    if (this.tab === 'buy') {
      for (const offer of npc.offers) {
        const def = ITEM_DEFINITIONS[offer.itemId];
        const canBuy = offer.stock > 0 && player.coins >= offer.buyPrice && this.inventorySystem.canAddItem(player.inventory, offer.itemId, 1);
        const card = document.createElement('div');
        card.className = 'pf-recipe-card';
        card.innerHTML = `
          <div class="pf-recipe-info">
            <img src="${this.atlas.getItemIconDataUrl(offer.itemId)}" alt="${def.name}" class="pf-recipe-icon" />
            <div>
              <div class="pf-recipe-title">${def.name}</div>
              <div class="pf-recipe-desc">${def.description} · Stock: ${offer.stock}</div>
            </div>
          </div>
          <button type="button" class="pf-btn-primary" ${canBuy ? '' : 'disabled'}>Buy · ${offer.buyPrice}c</button>
        `;
        card.querySelector('button')!.addEventListener('click', () => {
          const res = this.villagerSystem.buyFromVillager(player, npc, offer.id);
          this.msgEl.textContent = res.message;
          this.onChanged();
          this.render();
        });
        this.listEl.appendChild(card);
      }
    } else {
      // Aggregate unique sellable items in inventory
      const counts = new Map<ItemId, number>();
      for (const s of player.inventory.slots) {
        if (!s.itemId || s.count <= 0) continue;
        counts.set(s.itemId, (counts.get(s.itemId) ?? 0) + s.count);
      }

      let hasAny = false;
      for (const [itemId, total] of counts.entries()) {
        const def = ITEM_DEFINITIONS[itemId];
        const offer = npc.offers.find((o) => o.itemId === itemId);
        const sellPrice = offer ? offer.sellPrice : (def.sellPrice ?? 1);
        if (sellPrice <= 0) continue;
        hasAny = true;

        const card = document.createElement('div');
        card.className = 'pf-recipe-card';
        card.innerHTML = `
          <div class="pf-recipe-info">
            <img src="${this.atlas.getItemIconDataUrl(itemId)}" alt="${def.name}" class="pf-recipe-icon" />
            <div>
              <div class="pf-recipe-title">${def.name} (×${total})</div>
              <div class="pf-recipe-desc">Pays ${sellPrice} Coins each</div>
            </div>
          </div>
          <div class="pf-detail-actions">
            <button type="button" class="pf-btn-secondary" data-qty="1">+${sellPrice}c</button>
            ${total >= 5 ? `<button type="button" class="pf-btn-primary" data-qty="5">Sell 5 (+${sellPrice * 5}c)</button>` : ''}
          </div>
        `;
        card.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
          btn.addEventListener('click', () => {
            const qty = parseInt(btn.dataset.qty ?? '1', 10);
            const res = this.villagerSystem.sellToVillager(player, npc, itemId, qty);
            this.msgEl.textContent = res.message;
            this.onChanged();
            this.render();
          });
        });
        this.listEl.appendChild(card);
      }

      if (!hasAny) {
        this.listEl.innerHTML = `<div class="pf-empty-detail">Gather wood, fruit, stone, milk, wool, or crafted supplies to sell for coins.</div>`;
      }
    }
  }
}
