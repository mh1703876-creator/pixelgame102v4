import { ITEM_DEFINITIONS } from '../config/items';
import { STRUCTURE_DEFINITIONS } from '../config/structures';
import { EventBus } from '../core/EventBus';
import { CampfireCookingSlot, ItemId, PlayerState, WeatherData, WorldStructure } from '../core/Types';
import { createDefaultCookingSlots } from '../entities/Structure';
import { dist2D } from '../utils/MathUtils';
import { isPrecipitatingWeather } from '../world/EnvironmentSim';
import { WorldManager } from '../world/WorldManager';
import { GatheringSystem } from './GatheringSystem';
import { InventorySystem } from './InventorySystem';

export class CampfireSystem {
  private smokeTimer = 0;

  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly gathering: GatheringSystem,
    private readonly events: EventBus
  ) {}

  ensureSlots(campfire: WorldStructure): CampfireCookingSlot[] {
    if (!campfire.cookingSlots || campfire.cookingSlots.length === 0) {
      campfire.cookingSlots = createDefaultCookingSlots();
    }
    return campfire.cookingSlots;
  }

  isCampfireSheltered(campfire: WorldStructure): boolean {
    for (const s of this.world.structures.values()) {
      if (s.uid === campfire.uid) continue;
      const def = STRUCTURE_DEFINITIONS[s.kind];
      if (def.shelterRadius > 0 && dist2D(campfire.wx, campfire.wy, s.wx, s.wy) <= def.shelterRadius) {
        return true;
      }
    }
    return false;
  }

  refuel(player: PlayerState, campfire: WorldStructure, fuelItem: 'wood_log' | 'stick' = 'wood_log'): boolean {
    if (campfire.kind !== 'campfire') return false;
    const fuelAmount = fuelItem === 'wood_log' ? 45 : 18;
    if (!this.inventory.consumeItem(player.inventory, fuelItem, 1)) {
      return false;
    }
    campfire.fuel = Math.min(campfire.maxFuel, campfire.fuel + fuelAmount);
    campfire.isActive = campfire.fuel > 0;
    this.events.emit('audio:play', { sound: 'campfire' });
    return true;
  }

  toggleLit(campfire: WorldStructure): boolean {
    if (campfire.kind !== 'campfire') return false;
    if (campfire.isActive) {
      campfire.isActive = false;
      this.events.emit('audio:play', { sound: 'water' });
      return true;
    }
    if (campfire.fuel <= 0) {
      return false;
    }
    campfire.isActive = true;
    this.events.emit('audio:play', { sound: 'campfire' });
    return true;
  }

  addCookIngredient(player: PlayerState, campfire: WorldStructure, slotIdx: number, itemId: ItemId): boolean {
    const slots = this.ensureSlots(campfire);
    const slot = slots[slotIdx];
    const def = ITEM_DEFINITIONS[itemId];
    if (!slot || slot.inputItem || slot.outputItem || !def.cookOutputItem) return false;
    if (!this.inventory.consumeItem(player.inventory, itemId, 1)) return false;

    slot.inputItem = itemId;
    slot.outputItem = null;
    slot.outputCount = 0;
    slot.progress = 0;
    slot.duration = def.cookDurationSeconds ?? 5;
    this.events.emit('audio:play', { sound: 'ui' });
    return true;
  }

  collectCookingSlot(player: PlayerState, campfire: WorldStructure, slotIdx: number): boolean {
    const slots = this.ensureSlots(campfire);
    const slot = slots[slotIdx];
    if (!slot) return false;

    if (slot.outputItem && slot.outputCount > 0) {
      if (!this.inventory.canAddItem(player.inventory, slot.outputItem, slot.outputCount)) {
        this.events.emit('ui:notify', { kind: 'warning', title: 'Backpack Full' });
        return false;
      }
      this.inventory.addItem(player.inventory, slot.outputItem, slot.outputCount);
      this.events.emit('item:crafted', {
        itemId: slot.outputItem,
        count: slot.outputCount,
        recipeId: `cook_${slot.outputItem}`,
      });
      slot.outputItem = null;
      slot.outputCount = 0;
      slot.progress = 0;
      this.events.emit('audio:play', { sound: 'pickup' });
      return true;
    }

    // Cancel raw un-cooked input if tapped before completion
    if (slot.inputItem) {
      if (!this.inventory.canAddItem(player.inventory, slot.inputItem, 1)) {
        return false;
      }
      this.inventory.addItem(player.inventory, slot.inputItem, 1);
      slot.inputItem = null;
      slot.progress = 0;
      this.events.emit('audio:play', { sound: 'ui' });
      return true;
    }

    return false;
  }

  updateCampfires(dt: number, weather: WeatherData): void {
    this.smokeTimer += dt;
    const emitSmoke = this.smokeTimer >= 0.35;
    if (emitSmoke) this.smokeTimer = 0;

    const isRaining = weather.precipitation === 'RAIN' && isPrecipitatingWeather(weather.state);

    for (const s of this.world.structures.values()) {
      if (s.kind !== 'campfire') continue;
      if (!s.isActive) continue;

      const sheltered = this.isCampfireSheltered(s);
      let burnMult = 1.0;
      if (isRaining && !sheltered) {
        burnMult = weather.state === 'STORM' ? 4.2 : weather.state === 'HEAVY_RAIN' ? 2.6 : 1.5;
      }

      const burnRate = STRUCTURE_DEFINITIONS.campfire.fuelBurnPerSec * burnMult;
      s.fuel = Math.max(0, s.fuel - burnRate * dt);
      if (s.fuel <= 0) {
        s.isActive = false;
        this.events.emit('audio:play', { sound: 'water' });
        continue;
      }

      // Wind-responsive smoke particles
      if (emitSmoke) {
        this.gathering.spawnParticles(
          s.wx,
          s.wy,
          'smoke',
          isRaining && !sheltered ? '#b4c5cc' : '#9aa3a8',
          1,
          weather.windX,
          weather.windY
        );
      }

      // Advance cooking slots
      if (s.cookingSlots) {
        for (const slot of s.cookingSlots) {
          if (slot.inputItem && !slot.outputItem) {
            slot.progress += dt;
            if (slot.progress >= slot.duration) {
              const out = ITEM_DEFINITIONS[slot.inputItem].cookOutputItem;
              if (out) {
                slot.outputItem = out;
                slot.outputCount = 1;
              }
              slot.inputItem = null;
              slot.progress = 0;
              this.events.emit('audio:play', { sound: 'cook_done' });
            }
          }
        }
      }
    }
  }
}
