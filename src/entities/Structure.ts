import { STRUCTURE_DEFINITIONS } from '../config/structures';
import {
  CampfireCookingSlot,
  CropKind,
  InventorySlot,
  StructureKind,
  TentInteriorData,
  WorldStructure,
} from '../core/Types';

export function createDefaultCookingSlots(): CampfireCookingSlot[] {
  return [
    { inputItem: null, outputItem: null, outputCount: 0, progress: 0, duration: 5 },
    { inputItem: null, outputItem: null, outputCount: 0, progress: 0, duration: 5 },
  ];
}

export function createDefaultTentInterior(): TentInteriorData {
  return {
    lanternOn: true,
    storage: Array.from({ length: 16 }, () => ({ itemId: null, count: 0 })),
  };
}

export function createStructure(
  uid: string,
  kind: StructureKind,
  wx: number,
  wy: number,
  rotation = 0,
  villageId?: string,
  cropKind: CropKind = 'berry'
): WorldStructure {
  const def = STRUCTURE_DEFINITIONS[kind];
  let storage: InventorySlot[] | undefined;
  if (kind === 'chest') {
    storage = Array.from({ length: 16 }, () => ({ itemId: null, count: 0 }));
  } else if (kind === 'wooden_crate') {
    storage = Array.from({ length: 12 }, () => ({ itemId: null, count: 0 }));
  } else if (kind === 'clay_pot') {
    storage = Array.from({ length: 8 }, () => ({ itemId: null, count: 0 }));
  }

  const hasPassiveTimer =
    kind === 'chicken_coop' || kind === 'livestock_barn' || kind === 'beehive' || kind === 'birdhouse';

  return {
    uid,
    kind,
    wx,
    wy,
    fuel: kind === 'campfire' || kind === 'furnace' ? Math.round(def.maxFuel * 0.75) : def.maxFuel,
    maxFuel: def.maxFuel,
    rotation,
    health: 100,
    isActive:
      kind === 'campfire' ||
      kind === 'furnace' ||
      kind === 'lantern' ||
      kind === 'stone_lantern' ||
      kind === 'stone_statue' ||
      kind === 'koi_pond' ||
      kind === 'shelter' ||
      kind === 'gazebo' ||
      kind === 'livestock_barn' ||
      kind === 'tent' ||
      kind === 'cottage' ||
      kind === 'waystone' ||
      kind === 'village_lamp' ||
      kind === 'village_house',
    storage,
    growthTimer: kind === 'farm' ? 38 : undefined,
    cropKind: kind === 'farm' ? cropKind : undefined,
    watered: kind === 'farm' ? false : undefined,
    cookingSlots: kind === 'campfire' ? createDefaultCookingSlots() : undefined,
    tentInterior: kind === 'tent' || kind === 'cottage' ? createDefaultTentInterior() : undefined,
    signText: kind === 'signpost' ? 'Frontier Outpost' : undefined,
    villageId,
    passiveTimer: hasPassiveTimer ? 28 : undefined,
  };
}
