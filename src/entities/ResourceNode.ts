import { ItemId, NodeKind, ResourceNode } from '../core/Types';

export interface NodeLootEntry {
  itemId: ItemId;
  min: number;
  max: number;
  chance: number;
}

export interface NodeSpec {
  kind: NodeKind;
  name: string;
  maxHp: number;
  requiredTool: 'none' | 'axe' | 'pickaxe';
  blocking: boolean;
  regrowSeconds: number;
  handFruitItem?: ItemId;
  handFruitRegrowSeconds?: number;
  isTree?: boolean;
  isRock?: boolean;
  loot: NodeLootEntry[];
}

export const NODE_SPECS: Record<NodeKind, NodeSpec> = {
  oak_tree: {
    kind: 'oak_tree',
    name: 'Oak Tree',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 180,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 3, chance: 0.85 },
      { itemId: 'fiber', min: 1, max: 1, chance: 0.45 },
    ],
  },
  birch_tree: {
    kind: 'birch_tree',
    name: 'Silver Birch',
    maxHp: 5,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 170,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.85 },
    ],
  },
  pine_tree: {
    kind: 'pine_tree',
    name: 'Pine Tree',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 195,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.8 },
      { itemId: 'fiber', min: 1, max: 2, chance: 0.35 },
    ],
  },
  spruce_tree: {
    kind: 'spruce_tree',
    name: 'Highland Spruce',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 195,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 5, chance: 1 },
      { itemId: 'stick', min: 1, max: 3, chance: 0.8 },
    ],
  },
  willow_tree: {
    kind: 'willow_tree',
    name: 'Weeping Willow',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 190,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'fiber', min: 2, max: 3, chance: 0.8 },
    ],
  },
  sakura_tree: {
    kind: 'sakura_tree',
    name: 'Sakura Blossom',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 200,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'dye_rose', min: 1, max: 1, chance: 0.45 },
    ],
  },
  autumn_maple: {
    kind: 'autumn_maple',
    name: 'Crimson Maple',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 190,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 4, chance: 1 },
      { itemId: 'dye_red', min: 1, max: 1, chance: 0.35 },
    ],
  },
  jungle_tree: {
    kind: 'jungle_tree',
    name: 'Canopy Hardwood',
    maxHp: 8,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 185,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 5, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.7 },
      { itemId: 'fiber', min: 1, max: 3, chance: 0.8 },
    ],
  },
  coconut_palm: {
    kind: 'coconut_palm',
    name: 'Coconut Palm',
    maxHp: 5,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 175,
    handFruitItem: 'coconut',
    handFruitRegrowSeconds: 85,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 3, chance: 1 },
      { itemId: 'coconut', min: 1, max: 2, chance: 0.9 },
    ],
  },
  banana_tree: {
    kind: 'banana_tree',
    name: 'Banana Tree',
    maxHp: 5,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 165,
    handFruitItem: 'banana',
    handFruitRegrowSeconds: 75,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 1, max: 3, chance: 1 },
      { itemId: 'banana', min: 2, max: 3, chance: 0.95 },
    ],
  },
  baobab_tree: {
    kind: 'baobab_tree',
    name: 'Savanna Baobab',
    maxHp: 10,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 240,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 4, max: 7, chance: 1 },
      { itemId: 'stick', min: 2, max: 3, chance: 0.8 },
    ],
  },
  apple_tree: {
    kind: 'apple_tree',
    name: 'Apple Tree',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 210,
    handFruitItem: 'apple',
    handFruitRegrowSeconds: 85,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 3, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.8 },
      { itemId: 'apple', min: 1, max: 2, chance: 0.9 },
    ],
  },
  mango_tree: {
    kind: 'mango_tree',
    name: 'Mango Tree',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 210,
    handFruitItem: 'mango',
    handFruitRegrowSeconds: 90,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.75 },
      { itemId: 'mango', min: 1, max: 2, chance: 0.9 },
    ],
  },
  orange_tree: {
    kind: 'orange_tree',
    name: 'Orange Tree',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 205,
    handFruitItem: 'orange',
    handFruitRegrowSeconds: 85,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 3, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.75 },
      { itemId: 'orange', min: 1, max: 2, chance: 0.9 },
    ],
  },
  berry_tree: {
    kind: 'berry_tree',
    name: 'Mulberry Tree',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 195,
    handFruitItem: 'berry',
    handFruitRegrowSeconds: 70,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 3, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.8 },
      { itemId: 'berry', min: 2, max: 3, chance: 0.95 },
    ],
  },
  berry_bush: {
    kind: 'berry_bush',
    name: 'Berry Bush',
    maxHp: 2,
    requiredTool: 'none',
    blocking: true,
    regrowSeconds: 95,
    loot: [
      { itemId: 'berry', min: 2, max: 3, chance: 1 },
      { itemId: 'berry_seed', min: 1, max: 1, chance: 0.3 },
      { itemId: 'fiber', min: 1, max: 1, chance: 0.5 },
    ],
  },
  boulder: {
    kind: 'boulder',
    name: 'Frontier Boulder',
    maxHp: 6,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 240,
    isRock: true,
    loot: [
      { itemId: 'stone', min: 3, max: 5, chance: 1 },
      { itemId: 'coal', min: 1, max: 1, chance: 0.3 },
    ],
  },
  copper_vein: {
    kind: 'copper_vein',
    name: 'Copper Ore Vein',
    maxHp: 7,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 260,
    isRock: true,
    loot: [
      { itemId: 'copper_ore', min: 2, max: 4, chance: 1 },
      { itemId: 'stone', min: 1, max: 2, chance: 0.8 },
      { itemId: 'coal', min: 1, max: 2, chance: 0.45 },
    ],
  },
  iron_vein: {
    kind: 'iron_vein',
    name: 'Iron Ore Vein',
    maxHp: 9,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 300,
    isRock: true,
    loot: [
      { itemId: 'iron_ore', min: 2, max: 3, chance: 1 },
      { itemId: 'coal', min: 1, max: 2, chance: 0.6 },
      { itemId: 'stone', min: 1, max: 2, chance: 0.7 },
    ],
  },
  gold_vein: {
    kind: 'gold_vein',
    name: 'Gold Ore Vein',
    maxHp: 11,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 360,
    isRock: true,
    loot: [
      { itemId: 'gold_ore', min: 1, max: 3, chance: 1 },
      { itemId: 'stone', min: 2, max: 3, chance: 0.8 },
    ],
  },
  clay_deposit: {
    kind: 'clay_deposit',
    name: 'River Clay Deposit',
    maxHp: 4,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 180,
    isRock: true,
    loot: [
      { itemId: 'clay', min: 2, max: 4, chance: 1 },
      { itemId: 'stone', min: 1, max: 1, chance: 0.4 },
    ],
  },
  tall_grass: {
    kind: 'tall_grass',
    name: 'Tall Grass',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 65,
    loot: [
      { itemId: 'fiber', min: 1, max: 2, chance: 1 },
      { itemId: 'wheat_seed', min: 1, max: 1, chance: 0.18 },
      { itemId: 'stick', min: 1, max: 1, chance: 0.25 },
    ],
  },
  ferns: {
    kind: 'ferns',
    name: 'Jungle Fern',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 70,
    loot: [
      { itemId: 'fiber', min: 2, max: 3, chance: 1 },
      { itemId: 'carrot_seed', min: 1, max: 1, chance: 0.22 },
    ],
  },
  wild_cotton: {
    kind: 'wild_cotton',
    name: 'Wild Cotton',
    maxHp: 2,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 100,
    loot: [
      { itemId: 'cotton', min: 2, max: 3, chance: 1 },
      { itemId: 'cotton_seed', min: 1, max: 1, chance: 0.35 },
    ],
  },
  mushroom_patch: {
    kind: 'mushroom_patch',
    name: 'Forest Mushrooms',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 95,
    loot: [
      { itemId: 'berry', min: 1, max: 2, chance: 0.7 },
      { itemId: 'dye_red', min: 1, max: 1, chance: 0.45 },
    ],
  },
  hollow_log: {
    kind: 'hollow_log',
    name: 'Mossy Hollow Log',
    maxHp: 4,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 200,
    loot: [
      { itemId: 'wood_log', min: 2, max: 3, chance: 1 },
      { itemId: 'stick', min: 2, max: 3, chance: 0.9 },
      { itemId: 'pumpkin_seed', min: 1, max: 1, chance: 0.3 },
    ],
  },
  lily_pad: {
    kind: 'lily_pad',
    name: 'Blossoming Lily Pad',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 80,
    loot: [
      { itemId: 'fiber', min: 1, max: 2, chance: 1 },
      { itemId: 'dye_rose', min: 1, max: 1, chance: 0.4 },
    ],
  },
  reeds: {
    kind: 'reeds',
    name: 'River Reeds',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 75,
    loot: [
      { itemId: 'fiber', min: 2, max: 3, chance: 1 },
      { itemId: 'stick', min: 1, max: 1, chance: 0.5 },
    ],
  },
  cactus: {
    kind: 'cactus',
    name: 'Saguaro Cactus',
    maxHp: 5,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 150,
    loot: [
      { itemId: 'cactus_fruit', min: 1, max: 2, chance: 1 },
      { itemId: 'fiber', min: 1, max: 2, chance: 0.6 },
    ],
  },
  desert_rock: {
    kind: 'desert_rock',
    name: 'Sandstone Outcrop',
    maxHp: 6,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 240,
    isRock: true,
    loot: [
      { itemId: 'stone', min: 3, max: 5, chance: 1 },
      { itemId: 'copper_ore', min: 1, max: 2, chance: 0.35 },
    ],
  },
  desert_bloom: {
    kind: 'desert_bloom',
    name: 'Desert Bloom',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 120,
    loot: [
      { itemId: 'fiber', min: 1, max: 2, chance: 1 },
      { itemId: 'cactus_fruit', min: 1, max: 1, chance: 0.65 },
      { itemId: 'dye_gold', min: 1, max: 1, chance: 0.4 },
    ],
  },
  snow_spruce: {
    kind: 'snow_spruce',
    name: 'Snow Spruce',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 210,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.75 },
      { itemId: 'fiber', min: 1, max: 1, chance: 0.3 },
    ],
  },
  frozen_boulder: {
    kind: 'frozen_boulder',
    name: 'Frozen Boulder',
    maxHp: 7,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 250,
    isRock: true,
    loot: [
      { itemId: 'stone', min: 2, max: 4, chance: 1 },
      { itemId: 'ice_shard', min: 1, max: 2, chance: 0.45 },
      { itemId: 'iron_ore', min: 1, max: 1, chance: 0.3 },
    ],
  },
  ice_crystal: {
    kind: 'ice_crystal',
    name: 'Ice Crystal',
    maxHp: 5,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 260,
    isRock: true,
    loot: [
      { itemId: 'ice_shard', min: 2, max: 3, chance: 1 },
      { itemId: 'stone', min: 1, max: 2, chance: 0.45 },
    ],
  },
  gnarled_tree: {
    kind: 'gnarled_tree',
    name: 'Gnarled Ancient Oak',
    maxHp: 8,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 215,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 5, chance: 1 },
      { itemId: 'stick', min: 2, max: 3, chance: 0.85 },
      { itemId: 'mushroom_bolete', min: 1, max: 1, chance: 0.35 },
    ],
  },
  spiral_tree: {
    kind: 'spiral_tree',
    name: 'Spiral Topiary Pine',
    maxHp: 6,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 190,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 2, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 2, chance: 0.75 },
      { itemId: 'dye_emerald', min: 1, max: 1, chance: 0.3 },
    ],
  },
  cypress_tree: {
    kind: 'cypress_tree',
    name: 'Tall Cypress',
    maxHp: 7,
    requiredTool: 'axe',
    blocking: true,
    regrowSeconds: 195,
    isTree: true,
    loot: [
      { itemId: 'wood_log', min: 3, max: 4, chance: 1 },
      { itemId: 'stick', min: 1, max: 3, chance: 0.8 },
    ],
  },
  flower_bush: {
    kind: 'flower_bush',
    name: 'Flowering Hedge',
    maxHp: 2,
    requiredTool: 'none',
    blocking: true,
    regrowSeconds: 90,
    loot: [
      { itemId: 'fiber', min: 1, max: 2, chance: 1 },
      { itemId: 'dye_rose', min: 1, max: 1, chance: 0.55 },
      { itemId: 'dye_violet', min: 1, max: 1, chance: 0.35 },
    ],
  },
  submerged_boulder: {
    kind: 'submerged_boulder',
    name: 'Mossy River Rock',
    maxHp: 5,
    requiredTool: 'pickaxe',
    blocking: true,
    regrowSeconds: 220,
    isRock: true,
    loot: [
      { itemId: 'stone', min: 2, max: 4, chance: 1 },
      { itemId: 'clay', min: 1, max: 3, chance: 0.85 },
    ],
  },
  bolete_mushroom: {
    kind: 'bolete_mushroom',
    name: 'Brown Bolete Cluster',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 95,
    loot: [
      { itemId: 'mushroom_bolete', min: 1, max: 3, chance: 1 },
    ],
  },
  agaric_mushroom: {
    kind: 'agaric_mushroom',
    name: 'Crimson Agaric Cluster',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 105,
    loot: [
      { itemId: 'mushroom_agaric', min: 1, max: 2, chance: 1 },
      { itemId: 'dye_red', min: 1, max: 1, chance: 0.4 },
    ],
  },
  chanterelle_mushroom: {
    kind: 'chanterelle_mushroom',
    name: 'Golden Chanterelle Cluster',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 115,
    loot: [
      { itemId: 'mushroom_chanterelle', min: 1, max: 2, chance: 1 },
      { itemId: 'dye_gold', min: 1, max: 1, chance: 0.35 },
    ],
  },
  herb_patch: {
    kind: 'herb_patch',
    name: 'Wild Mint Patch',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 80,
    loot: [
      { itemId: 'herb_mint', min: 1, max: 3, chance: 1 },
      { itemId: 'fiber', min: 1, max: 1, chance: 0.5 },
    ],
  },
  lotus_cluster: {
    kind: 'lotus_cluster',
    name: 'Sacred Water Lotus',
    maxHp: 1,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 95,
    loot: [
      { itemId: 'fiber', min: 1, max: 2, chance: 1 },
      { itemId: 'dye_rose', min: 1, max: 1, chance: 0.65 },
      { itemId: 'herb_mint', min: 1, max: 1, chance: 0.45 },
    ],
  },
  vine_cluster: {
    kind: 'vine_cluster',
    name: 'Cliff Hanging Vines',
    maxHp: 2,
    requiredTool: 'none',
    blocking: false,
    regrowSeconds: 85,
    loot: [
      { itemId: 'fiber', min: 2, max: 3, chance: 1 },
      { itemId: 'rope', min: 1, max: 1, chance: 0.45 },
    ],
  },
};

export function createResourceNode(
  uid: string,
  kind: NodeKind,
  wx: number,
  wy: number,
  variant = 0
): ResourceNode {
  const spec = NODE_SPECS[kind];
  return {
    uid,
    kind,
    wx,
    wy,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    requiredTool: spec.requiredTool,
    shakeTimer: 0,
    flashTimer: 0,
    harvestable: true,
    regrowTimer: 0,
    fruitReady: spec.handFruitItem ? true : undefined,
    fruitRegrowTimer: 0,
    fallTimer: 0,
    variant,
  };
}

export function isNodeBlocking(node: ResourceNode): boolean {
  return node.harvestable && NODE_SPECS[node.kind].blocking;
}

export function getNodeDamageStage(node: ResourceNode): 0 | 1 | 2 | 3 | 4 {
  if (!node.harvestable || node.hp <= 0) return 4;
  const ratio = node.hp / Math.max(1, node.maxHp);
  if (ratio > 0.78) return 0;
  if (ratio > 0.52) return 1;
  if (ratio > 0.28) return 2;
  return 3;
}
