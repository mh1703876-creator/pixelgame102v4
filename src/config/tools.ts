import { ItemId, NodeKind, ToolKind } from '../core/Types';

export interface ToolRequirementSpec {
  requiredTool: 'none' | 'axe' | 'pickaxe';
  minToolTier?: number;
  preferredToolItem?: ItemId;
  allowBareHandsDestruction: boolean;
  handFruitItem?: ItemId;
  toolMismatchMessage: string;
}

export const TOOL_REQUIREMENTS: Record<NodeKind, ToolRequirementSpec> = {
  oak_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop wood',
  },
  birch_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop birch wood',
  },
  pine_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop pine wood',
  },
  spruce_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop spruce wood',
  },
  willow_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop willow wood',
  },
  sakura_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop sakura wood',
  },
  autumn_maple: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop maple wood',
  },
  jungle_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop jungle timber',
  },
  coconut_palm: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'coconut',
    toolMismatchMessage: 'Equip an Axe to fell palm, or pick Coconuts by hand',
  },
  banana_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'banana',
    toolMismatchMessage: 'Equip an Axe to cut tree, or pick Bananas by hand',
  },
  baobab_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'copper_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to fell baobab',
  },
  apple_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'apple',
    toolMismatchMessage: 'Equip an Axe to fell tree, or pick Apples by hand',
  },
  mango_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'mango',
    toolMismatchMessage: 'Equip an Axe to fell tree, or pick Mangoes by hand',
  },
  orange_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'orange',
    toolMismatchMessage: 'Equip an Axe to fell tree, or pick Oranges by hand',
  },
  berry_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    handFruitItem: 'berry',
    toolMismatchMessage: 'Equip an Axe to fell tree, or pick Berries by hand',
  },
  berry_bush: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    handFruitItem: 'berry',
    toolMismatchMessage: '',
  },
  tall_grass: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  ferns: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  wild_cotton: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  mushroom_patch: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  hollow_log: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: true,
    toolMismatchMessage: 'Requires an Axe for clean timber, or break slowly by hand',
  },
  lily_pad: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  reeds: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  boulder: {
    requiredTool: 'pickaxe',
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe in hand slots to mine stone',
  },
  copper_vein: {
    requiredTool: 'pickaxe',
    minToolTier: 1,
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe to mine Copper Ore',
  },
  iron_vein: {
    requiredTool: 'pickaxe',
    minToolTier: 2,
    preferredToolItem: 'copper_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Copper or Iron Pickaxe to mine Iron Ore',
  },
  gold_vein: {
    requiredTool: 'pickaxe',
    minToolTier: 2,
    preferredToolItem: 'iron_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Copper or Iron Pickaxe to mine Gold Ore',
  },
  clay_deposit: {
    requiredTool: 'pickaxe',
    minToolTier: 1,
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: true,
    toolMismatchMessage: 'Use a Pickaxe to dig River Clay fast',
  },
  cactus: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to harvest cactus safely',
  },
  desert_rock: {
    requiredTool: 'pickaxe',
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe in hand slots to mine sandstone',
  },
  desert_bloom: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  snow_spruce: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop snow spruce',
  },
  frozen_boulder: {
    requiredTool: 'pickaxe',
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe in hand slots to break frozen rock',
  },
  ice_crystal: {
    requiredTool: 'pickaxe',
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe in hand slots to harvest ice crystals',
  },
  gnarled_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop gnarled timber',
  },
  spiral_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop topiary wood',
  },
  cypress_tree: {
    requiredTool: 'axe',
    preferredToolItem: 'stone_axe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires an Axe in hand slots to chop cypress wood',
  },
  flower_bush: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  submerged_boulder: {
    requiredTool: 'pickaxe',
    preferredToolItem: 'stone_pickaxe',
    allowBareHandsDestruction: false,
    toolMismatchMessage: 'Requires a Pickaxe to chip river stone & clay',
  },
  bolete_mushroom: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  agaric_mushroom: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  chanterelle_mushroom: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  herb_patch: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  lotus_cluster: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
  vine_cluster: {
    requiredTool: 'none',
    allowBareHandsDestruction: true,
    toolMismatchMessage: '',
  },
};

export function doesToolSatisfyNode(tool: ToolKind, kind: NodeKind, toolTier = 1): boolean {
  const req = TOOL_REQUIREMENTS[kind];
  if (req.requiredTool === 'none') return true;
  if (tool !== req.requiredTool) return false;
  if (req.minToolTier && toolTier < req.minToolTier) return false;
  return true;
}
