import { ITEM_DEFINITIONS } from '../config/items';
import { BiomeId, ItemId, TradeOffer, VillagerEntity, VillagerProfession } from '../core/Types';

const NAMES_BY_PROF: Record<VillagerProfession, string[]> = {
  general_trader: ['Alden', 'Rowan', 'Maren', 'Tobin'],
  farmer: ['Bram', 'Clara', 'Hollis', 'Pippa'],
  wood_trader: ['Cedric', 'Bryn', 'Kael', 'Tamsin'],
  food_trader: ['Nora', 'Gideon', 'Faye', 'Otis'],
  tailor: ['Sora', 'Elowen', 'Linnea', 'Vesper'],
  blacksmith: ['Doran', 'Garrick', 'Hilda', 'Torin'],
};

const INVENTORY_BY_PROF: Record<VillagerProfession, ItemId[]> = {
  general_trader: ['empty_bottle', 'torch', 'campfire_kit', 'tent_kit', 'wooden_chest', 'lantern_kit', 'fishing_rod', 'wooden_raft'],
  farmer: ['berry_seed', 'wheat_seed', 'carrot_seed', 'pumpkin_seed', 'cotton_seed', 'berry', 'apple', 'milk_bottle'],
  wood_trader: ['wood_log', 'stick', 'stone', 'fiber', 'bridge_kit', 'dock_kit', 'fence_kit', 'workbench'],
  food_trader: ['cooked_berry', 'baked_apple', 'bread', 'cooked_meat', 'cooked_fish', 'fruit_salad', 'water_bottle'],
  tailor: ['cloth', 'wool', 'dye_red', 'dye_blue', 'dye_gold', 'dye_emerald', 'straw_hat', 'summer_dress'],
  blacksmith: ['copper_ingot', 'iron_ingot', 'coal', 'copper_axe', 'copper_pickaxe', 'hoe', 'watering_can', 'miner_helmet'],
};

export function createTradeOffers(profession: VillagerProfession): TradeOffer[] {
  return INVENTORY_BY_PROF[profession].map((itemId, i) => {
    const def = ITEM_DEFINITIONS[itemId];
    return {
      id: `offer_${profession}_${i}_${itemId}`,
      itemId,
      buyPrice: def?.buyPrice ?? 8,
      sellPrice: def?.sellPrice ?? 3,
      stock: 8,
      maxStock: 8,
    };
  });
}

export function createVillager(
  uid: string,
  villageId: string,
  biome: BiomeId,
  profession: VillagerProfession,
  homeWx: number,
  homeWy: number,
  workWx: number,
  workWy: number,
  variantIndex: number
): VillagerEntity {
  const pool = NAMES_BY_PROF[profession];
  const name = pool[variantIndex % pool.length];
  return {
    uid,
    name,
    profession,
    villageId,
    biome,
    wx: workWx,
    wy: workWy,
    vx: 0,
    vy: 0,
    facing: 'S',
    homeWx,
    homeWy,
    workWx,
    workWy,
    scheduleState: 'working',
    stateTimer: 1.5,
    animTime: variantIndex * 0.7,
    offers: createTradeOffers(profession),
  };
}
