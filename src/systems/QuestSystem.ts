import { ITEM_DEFINITIONS } from '../config/items';
import { createInitialQuests } from '../config/progression';
import { EventBus } from '../core/EventBus';
import { BiomeId, ItemId, PlayerState, QuestDefinition, RecipeDefinition, StructureKind } from '../core/Types';
import { ProgressionSystem } from './ProgressionSystem';

export class QuestSystem {
  public quests: QuestDefinition[];

  constructor(
    private readonly events: EventBus,
    private readonly progression: ProgressionSystem
  ) {
    this.quests = createInitialQuests();
  }

  loadQuests(quests: QuestDefinition[]): void {
    if (!quests || quests.length === 0) {
      this.quests = createInitialQuests();
      return;
    }
    const defaults = createInitialQuests();
    const byId = new Map(quests.map((q) => [q.id, q]));
    for (const def of defaults) {
      if (!byId.has(def.id)) {
        quests.push(def);
      }
    }
    this.quests = quests;
  }

  onItemGathered(player: PlayerState, itemId: ItemId, count: number): void {
    this.advanceObjective(player, 'gather_basic', count);
    this.advanceObjective(player, 'rep_gather', count);
    if (
      itemId === 'cactus_fruit' ||
      itemId === 'ice_shard' ||
      itemId === 'mango' ||
      itemId === 'orange' ||
      itemId === 'apple' ||
      itemId === 'banana' ||
      itemId === 'coconut' ||
      itemId === 'gold_ore'
    ) {
      this.advanceObjective(player, 'gather_rare', count);
    }
  }

  onItemCrafted(player: PlayerState, itemId: ItemId, count = 1, category?: RecipeDefinition['category']): void {
    if (
      itemId === 'stone_axe' ||
      itemId === 'stone_pickaxe' ||
      itemId === 'copper_axe' ||
      itemId === 'copper_pickaxe' ||
      itemId === 'iron_axe' ||
      itemId === 'iron_pickaxe'
    ) {
      this.advanceObjective(player, 'craft_tool', count);
    }
    if (itemId === 'copper_ingot' || itemId === 'iron_ingot' || itemId === 'gold_ingot') {
      this.advanceObjective(player, 'smelt_ingot', count);
    }
    if (category === 'clothing' || ITEM_DEFINITIONS[itemId]?.category === 'clothing') {
      this.advanceObjective(player, 'craft_clothing', count);
    }
  }

  onFishCaught(player: PlayerState): void {
    this.advanceObjective(player, 'catch_fish', 1);
  }

  onStructurePlaced(player: PlayerState, kind: StructureKind): void {
    if (kind === 'campfire') {
      this.advanceObjective(player, 'place_campfire', 1);
    }
    if (kind === 'tent' || kind === 'cottage') {
      this.advanceObjective(player, 'place_tent', 1);
    }
    this.advanceObjective(player, 'build_structures', 1);
  }

  onNightSurvived(player: PlayerState): void {
    this.advanceObjective(player, 'survive_night', 1);
  }

  onBiomeDiscovered(player: PlayerState, discoveredCount: number, _biome: BiomeId): void {
    this.setObjectiveProgress(player, 'discover_biome', discoveredCount);
  }

  onLandmarkDiscovered(player: PlayerState): void {
    this.advanceObjective(player, 'discover_landmark', 1);
  }

  onVillageDiscovered(player: PlayerState): void {
    this.advanceObjective(player, 'discover_village', 1);
  }

  onTradeCompleted(player: PlayerState): void {
    this.advanceObjective(player, 'complete_trade', 1);
  }

  onBeaconActivated(player: PlayerState): void {
    this.advanceObjective(player, 'activate_beacon', 1);
  }

  private advanceObjective(player: PlayerState, objId: string, delta: number): void {
    for (const quest of this.quests) {
      if (quest.completed) continue;
      for (const obj of quest.objectives) {
        if (obj.id === objId && !obj.completed) {
          obj.current = Math.min(obj.target, obj.current + delta);
          if (obj.current >= obj.target) {
            obj.completed = true;
          }
          this.checkQuestCompletion(player, quest);
          this.events.emit('quest:updated', { quest });
        }
      }
    }
  }

  private setObjectiveProgress(player: PlayerState, objId: string, value: number): void {
    for (const quest of this.quests) {
      if (quest.completed) continue;
      for (const obj of quest.objectives) {
        if (obj.id === objId && !obj.completed) {
          obj.current = Math.min(obj.target, Math.max(obj.current, value));
          if (obj.current >= obj.target) {
            obj.completed = true;
          }
          this.checkQuestCompletion(player, quest);
          this.events.emit('quest:updated', { quest });
        }
      }
    }
  }

  private checkQuestCompletion(player: PlayerState, quest: QuestDefinition): void {
    if (quest.completed) return;
    if (quest.objectives.every((o) => o.completed)) {
      quest.completed = true;
      this.progression.grantXp(player, quest.xpReward, quest.title);
      this.events.emit('quest:completed', { quest });
      this.events.emit('audio:play', { sound: 'levelup' });
      this.events.emit('ui:notify', {
        kind: 'quest',
        title: `Quest Complete: ${quest.title}`,
        subtitle: `+${quest.xpReward} XP`,
      });

      if (quest.category === 'repeatable') {
        for (const o of quest.objectives) {
          o.current = 0;
          o.completed = false;
        }
        quest.completed = false;
      }
    }
  }
}
