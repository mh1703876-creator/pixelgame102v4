import { QuestDefinition, SkillId, SkillMap } from '../core/Types';

export function xpForNextLevel(level: number): number {
  return Math.max(100, level * 100);
}

export function xpForNextSkillLevel(level: number): number {
  return 40 + level * 35;
}

export function createInitialSkills(): SkillMap {
  return {
    woodcutting: { level: 1, xp: 0 },
    mining: { level: 1, xp: 0 },
    foraging: { level: 1, xp: 0 },
    farming: { level: 1, xp: 0 },
    tailoring: { level: 1, xp: 0 },
    cooking: { level: 1, xp: 0 },
    swimming: { level: 1, xp: 0 },
    exploration: { level: 1, xp: 0 },
  };
}

export const SKILL_LABELS: Record<SkillId, { name: string; perk: string }> = {
  woodcutting: { name: 'Woodcutting', perk: '+Chop Damage per level' },
  mining: { name: 'Mining', perk: '+Pickaxe Damage per level' },
  foraging: { name: 'Foraging', perk: '+Hand Gather Speed per level' },
  farming: { name: 'Farming', perk: '+Crop Care & Harvest XP' },
  tailoring: { name: 'Tailoring', perk: '+Loom & Clothing Mastery' },
  cooking: { name: 'Cooking', perk: '+Campfire Culinary Mastery' },
  swimming: { name: 'Swimming', perk: '+Swim Speed & -Stamina Drain' },
  exploration: { name: 'Exploration', perk: '+Landmark & Biome Mastery' },
};

export function createInitialQuests(): QuestDefinition[] {
  return [
    {
      id: 'quest_first_tool',
      title: 'Frontier Tools',
      description: 'Gather sticks and stones, or trade in a village, then craft a Stone Axe or Pickaxe.',
      category: 'main',
      xpReward: 60,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'gather_basic', description: 'Gather 6 resources', current: 0, target: 6, completed: false },
        { id: 'craft_tool', description: 'Craft a Stone Axe or Pickaxe', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_first_camp',
      title: 'Establish Camp',
      description: 'Craft and place a Campfire to stay warm and cook meals.',
      category: 'main',
      xpReward: 80,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'place_campfire', description: 'Build a Campfire', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_pitch_tent',
      title: 'Home Under Canvas',
      description: 'Craft an Explorer Tent, pitch it on level ground, and step inside to rest.',
      category: 'main',
      xpReward: 110,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'place_tent', description: 'Pitch an Explorer Tent', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_angler',
      title: 'River Angler',
      description: 'Craft a Fishing Rod from twigs and rope, then cast into rivers or ponds to catch fish.',
      category: 'main',
      xpReward: 95,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'catch_fish', description: 'Catch 2 fish', current: 0, target: 2, completed: false },
      ],
    },
    {
      id: 'quest_metallurgy',
      title: 'Copper & Forge',
      description: 'Mine Copper Ore from hills, build a Smelter Furnace, and smelt Copper Ingots.',
      category: 'main',
      xpReward: 120,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'smelt_ingot', description: 'Smelt 2 Metal Ingots', current: 0, target: 2, completed: false },
      ],
    },
    {
      id: 'quest_tailor',
      title: 'Frontier Wardrobe',
      description: 'Build a Tailoring Loom and craft a wearable hat, outfit, or backpack.',
      category: 'side',
      xpReward: 115,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'craft_clothing', description: 'Craft 1 wearable clothing or pack', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_survive_night',
      title: 'Outlast the Dark',
      description: 'Make it safely through your first frontier night.',
      category: 'main',
      xpReward: 100,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'survive_night', description: 'Survive 1 night', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_new_biome',
      title: 'Beyond the Meadow',
      description: 'Venture outward to discover Jungle, Desert, Swamp, Savanna, Taiga, or Tundra biomes.',
      category: 'main',
      xpReward: 120,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'discover_biome', description: 'Discover 3 biomes', current: 1, target: 3, completed: false },
      ],
    },
    {
      id: 'quest_visit_village',
      title: 'Frontier Neighbor',
      description: 'Locate a frontier village and trade goods with a villager.',
      category: 'main',
      xpReward: 130,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'discover_village', description: 'Discover a Village', current: 0, target: 1, completed: false },
        { id: 'complete_trade', description: 'Trade with a Villager', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'quest_activate_beacon',
      title: 'Light the Frontier',
      description: 'Craft a Workbench and Beacon, or locate and ignite an ancient beacon.',
      category: 'main',
      xpReward: 180,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'activate_beacon', description: 'Activate 1 Frontier Beacon', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'side_builder',
      title: 'Homesteader',
      description: 'Construct structures such as a Tent, Cottage, Shelter, Chest, Workbench, or Bridge.',
      category: 'side',
      xpReward: 90,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'build_structures', description: 'Build 4 structures', current: 0, target: 4, completed: false },
      ],
    },
    {
      id: 'side_explorer',
      title: 'Cartographer',
      description: 'Explore uncharted territory and uncover a frontier landmark.',
      category: 'side',
      xpReward: 110,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'discover_landmark', description: 'Discover 1 landmark', current: 0, target: 1, completed: false },
      ],
    },
    {
      id: 'side_rare_crystals',
      title: 'Sun, Tropics & Frost',
      description: 'Collect rare biome harvests from Jungle, Desert, Swamp, or Snow regions.',
      category: 'side',
      xpReward: 130,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'gather_rare', description: 'Gather 4 rare biome items', current: 0, target: 4, completed: false },
      ],
    },
    {
      id: 'rep_forager',
      title: 'Supply Run',
      description: 'Gather logs, stones, fruit, and fiber to keep camp well-stocked.',
      category: 'repeatable',
      xpReward: 55,
      unlocked: true,
      completed: false,
      objectives: [
        { id: 'rep_gather', description: 'Gather 12 resources', current: 0, target: 12, completed: false },
      ],
    },
  ];
}
