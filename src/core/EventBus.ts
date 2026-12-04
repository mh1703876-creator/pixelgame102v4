import {
  BiomeId,
  CraftingStationKind,
  CropKind,
  ItemId,
  LandmarkData,
  NotificationKind,
  QuestDefinition,
  RecipeDefinition,
  StructureKind,
  WeatherState,
  WildlifeKind,
} from './Types';

export interface GameEvents {
  'player:moved': { wx: number; wy: number };
  'player:damaged': { amount: number; reason: string };
  'player:died': { wx: number; wy: number };
  'player:respawned': { wx: number; wy: number };
  'resource:hit': { kind: string; wx: number; wy: number; tool: string };
  'resource:destroyed': { kind: string; wx: number; wy: number };
  'item:picked': { itemId: ItemId; count: number };
  'item:crafted': {
    itemId: ItemId;
    count: number;
    recipeId: string;
    station?: CraftingStationKind;
    category?: RecipeDefinition['category'];
  };
  'item:used': { itemId: ItemId };
  'fish:caught': { itemId: ItemId; biome: BiomeId };
  'crop:harvested': { crop: CropKind };
  'animal:tamed': { kind: WildlifeKind };
  'structure:placed': { kind: StructureKind; wx: number; wy: number };
  'structure:interacted': { kind: StructureKind; uid: string };
  'beacon:activated': { uid: string; wx: number; wy: number };
  'chunk:discovered': { cx: number; cy: number };
  'biome:discovered': { biome: BiomeId };
  'landmark:discovered': { landmark: LandmarkData };
  'village:discovered': { uid: string; name: string };
  'night:survived': { dayCount: number };
  'xp:gained': { amount: number; source: string };
  'level:up': { level: number };
  'quest:updated': { quest: QuestDefinition };
  'quest:completed': { quest: QuestDefinition };
  'weather:changed': { state: WeatherState };
  'inventory:changed': void;
  'trade:completed': { itemId: ItemId; count: number; coinsDelta: number };
  'interior:entered': { structureUid: string };
  'interior:exited': { structureUid: string };
  'ui:openPanel': {
    panel:
      | 'inventory'
      | 'crafting'
      | 'quests'
      | 'map'
      | 'pause'
      | 'settings'
      | 'chest'
      | 'campfire'
      | 'trade'
      | 'tent_chest'
      | 'wardrobe'
      | 'signpost'
      | 'waystone'
      | null;
    chestUid?: string;
    campfireUid?: string;
    villagerUid?: string;
    structureUid?: string;
    station?: CraftingStationKind;
  };
  'ui:notify': { kind: NotificationKind; title: string; subtitle?: string };
  'audio:play': { sound: string; volume?: number };
  'game:saved': { manual: boolean; ok: boolean };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEvents, Set<Listener<never>>>();

  on<K extends keyof GameEvents>(event: K, fn: Listener<GameEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<never>);
    return () => {
      set?.delete(fn as Listener<never>);
    };
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<GameEvents[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
