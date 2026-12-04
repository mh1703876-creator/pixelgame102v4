import { ITEM_DEFINITIONS } from '../config/items';
import { RECIPES } from '../config/recipes';
import { EventBus } from '../core/EventBus';
import { CraftingStationKind, ItemId, PlayerState, RecipeDefinition } from '../core/Types';
import { dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { InventorySystem } from './InventorySystem';

export interface CraftCheckResult {
  canCraft: boolean;
  missingIngredients: { itemId: ItemId; have: number; need: number }[];
  missingStation?: CraftingStationKind;
}

export class CraftingSystem {
  public craftFromNearbyChests = true;

  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly events: EventBus
  ) {}

  isNearStation(player: PlayerState, station: CraftingStationKind): boolean {
    for (const s of this.world.structures.values()) {
      if (s.kind !== station) continue;
      if (station === 'campfire' && !s.isActive) continue;
      if (dist2D(player.wx, player.wy, s.wx, s.wy) <= 3.8) {
        return true;
      }
    }
    return false;
  }

  isNearLitCampfire(player: PlayerState): boolean {
    return this.isNearStation(player, 'campfire');
  }

  isNearWorkbench(player: PlayerState): boolean {
    return this.isNearStation(player, 'workbench');
  }

  getNearbyStations(player: PlayerState): Set<CraftingStationKind> {
    const stations = new Set<CraftingStationKind>();
    for (const s of this.world.structures.values()) {
      if (dist2D(player.wx, player.wy, s.wx, s.wy) <= 3.8) {
        if (
          s.kind === 'campfire' ||
          s.kind === 'workbench' ||
          s.kind === 'furnace' ||
          s.kind === 'anvil' ||
          s.kind === 'loom' ||
          s.kind === 'carpenter' ||
          s.kind === 'windmill'
        ) {
          if (s.kind === 'campfire' && !s.isActive) continue;
          stations.add(s.kind);
        }
      }
    }
    return stations;
  }

  private getAvailableIngredientCount(player: PlayerState, itemId: ItemId): number {
    let total = this.inventory.getItemCount(player.inventory, itemId);
    if (!this.craftFromNearbyChests) return total;

    for (const s of this.world.structures.values()) {
      if (s.kind !== 'chest' || !s.storage) continue;
      if (dist2D(player.wx, player.wy, s.wx, s.wy) > 4.8) continue;
      for (const slot of s.storage) {
        if (slot.itemId === itemId) total += slot.count;
      }
    }
    return total;
  }

  private consumeIngredientWithChests(player: PlayerState, itemId: ItemId, count: number): boolean {
    if (this.getAvailableIngredientCount(player, itemId) < count) return false;
    let remaining = count;

    const invHas = this.inventory.getItemCount(player.inventory, itemId);
    const takeInv = Math.min(invHas, remaining);
    if (takeInv > 0) {
      this.inventory.consumeItem(player.inventory, itemId, takeInv);
      remaining -= takeInv;
    }

    if (remaining > 0 && this.craftFromNearbyChests) {
      for (const s of this.world.structures.values()) {
        if (remaining <= 0) break;
        if (s.kind !== 'chest' || !s.storage) continue;
        if (dist2D(player.wx, player.wy, s.wx, s.wy) > 4.8) continue;
        for (const slot of s.storage) {
          if (remaining <= 0) break;
          if (slot.itemId === itemId && slot.count > 0) {
            const mv = Math.min(slot.count, remaining);
            slot.count -= mv;
            remaining -= mv;
            if (slot.count <= 0) this.inventory.clearSlot(slot);
          }
        }
      }
    }
    return remaining === 0;
  }

  checkRecipe(player: PlayerState, recipe: RecipeDefinition): CraftCheckResult {
    const missingIngredients: CraftCheckResult['missingIngredients'] = [];
    for (const ing of recipe.ingredients) {
      const have = this.getAvailableIngredientCount(player, ing.itemId);
      if (have < ing.count) {
        missingIngredients.push({ itemId: ing.itemId, have, need: ing.count });
      }
    }

    let missingStation: CraftingStationKind | undefined;
    if (recipe.station) {
      if (!this.isNearStation(player, recipe.station)) {
        missingStation = recipe.station;
      }
    } else if (recipe.requiresCampfire && !this.isNearLitCampfire(player)) {
      missingStation = 'campfire';
    } else if (recipe.requiresWorkbench && !this.isNearWorkbench(player)) {
      missingStation = 'workbench';
    }

    return {
      canCraft: missingIngredients.length === 0 && !missingStation,
      missingIngredients,
      missingStation,
    };
  }

  craft(player: PlayerState, recipeId: string): boolean {
    if (player.deathTimer > 0) return false;
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;

    const check = this.checkRecipe(player, recipe);
    if (!check.canCraft) {
      return false;
    }

    if (!this.inventory.canAddItem(player.inventory, recipe.outputItem, recipe.outputCount)) {
      this.events.emit('ui:notify', {
        kind: 'warning',
        title: 'Inventory Full',
        subtitle: 'Free a slot or store items in a chest',
      });
      return false;
    }

    for (const ing of recipe.ingredients) {
      if (this.getAvailableIngredientCount(player, ing.itemId) < ing.count) {
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.consumeIngredientWithChests(player, ing.itemId, ing.count);
    }

    this.inventory.addItem(player.inventory, recipe.outputItem, recipe.outputCount);
    this.inventory.syncEquippedTool(player);

    const def = ITEM_DEFINITIONS[recipe.outputItem];
    const craftSound =
      recipe.station === 'furnace'
        ? 'smelt'
        : recipe.station === 'anvil'
          ? 'forge'
          : recipe.station === 'loom'
            ? 'sew'
            : 'craft';

    this.events.emit('item:crafted', {
      itemId: recipe.outputItem,
      count: recipe.outputCount,
      recipeId: recipe.id,
      station: recipe.station,
      category: recipe.category,
    });
    this.events.emit('audio:play', { sound: craftSound });
    this.events.emit('ui:notify', {
      kind: 'pickup',
      title: `Crafted ${recipe.outputCount}× ${def.name}`,
    });

    return true;
  }
}
