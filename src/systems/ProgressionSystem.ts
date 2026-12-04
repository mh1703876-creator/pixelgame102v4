import { BIOME_DEFINITIONS } from '../config/biomes';
import { XP_REWARDS } from '../config/constants';
import { createInitialSkills, SKILL_LABELS, xpForNextLevel, xpForNextSkillLevel } from '../config/progression';
import { EventBus } from '../core/EventBus';
import { BiomeId, PlayerState, ProgressionState, SkillId } from '../core/Types';
import { chunkKey } from '../utils/Hash';
import { worldToChunkCoord } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';

export function createInitialProgression(): ProgressionState {
  return {
    discoveredChunks: [],
    discoveredBiomes: ['NORMAL'],
    discoveredLandmarks: [],
    discoveredVillages: [],
    activatedBeacons: [],
    totalGathered: 0,
    totalCrafted: 0,
    totalBuilt: 0,
    unlockedRecipes: [],
  };
}

export class ProgressionSystem {
  private discoveredChunkSet = new Set<string>();
  private discoveredBiomeSet = new Set<BiomeId>(['NORMAL']);
  private discoveredLandmarkSet = new Set<string>();
  private activatedBeaconSet = new Set<string>();

  constructor(
    public state: ProgressionState,
    private readonly events: EventBus
  ) {
    this.syncSets();
  }

  loadState(state: ProgressionState): void {
    this.state = {
      ...createInitialProgression(),
      ...state,
      discoveredVillages: Array.isArray(state.discoveredVillages) ? state.discoveredVillages : [],
    };
    this.syncSets();
  }

  private syncSets(): void {
    this.discoveredChunkSet = new Set(this.state.discoveredChunks);
    this.discoveredBiomeSet = new Set(this.state.discoveredBiomes);
    this.discoveredLandmarkSet = new Set(this.state.discoveredLandmarks);
    this.activatedBeaconSet = new Set(this.state.activatedBeacons);
  }

  getGatheringBonus(player: PlayerState): number {
    return (player.level - 1) * 0.35;
  }

  getPickupRadiusBonus(player: PlayerState): number {
    return Math.min(1.5, (player.level - 1) * 0.15);
  }

  grantSkillXp(player: PlayerState, skill: SkillId, amount: number): void {
    if (amount <= 0) return;
    if (!player.skills) player.skills = createInitialSkills();
    const entry = player.skills[skill];
    entry.xp += amount;
    while (entry.xp >= xpForNextSkillLevel(entry.level)) {
      entry.xp -= xpForNextSkillLevel(entry.level);
      entry.level += 1;
      const label = SKILL_LABELS[skill];
      this.events.emit('audio:play', { sound: 'levelup' });
      this.events.emit('ui:notify', {
        kind: 'levelup',
        title: `${label.name} Lv ${entry.level}!`,
        subtitle: label.perk,
      });
    }
  }

  grantXp(player: PlayerState, amount: number, source: string): void {
    if (amount <= 0) return;
    player.xp += amount;
    this.events.emit('xp:gained', { amount, source });

    while (player.xp >= xpForNextLevel(player.level)) {
      player.xp -= xpForNextLevel(player.level);
      player.level += 1;
      player.stats.maxStamina += 8;
      player.stats.stamina = player.stats.maxStamina;
      this.events.emit('level:up', { level: player.level });
      this.events.emit('audio:play', { sound: 'levelup' });
      this.events.emit('ui:notify', {
        kind: 'levelup',
        title: `Level ${player.level} Reached!`,
        subtitle: '+8 Max Stamina · Improved gathering & pickup range',
      });
    }
  }

  checkExploration(player: PlayerState, world: WorldManager): void {
    const cx = worldToChunkCoord(player.wx);
    const cy = worldToChunkCoord(player.wy);
    const key = chunkKey(cx, cy);

    if (!this.discoveredChunkSet.has(key)) {
      this.discoveredChunkSet.add(key);
      this.state.discoveredChunks.push(key);
      this.grantXp(player, XP_REWARDS.NEW_CHUNK, 'New Territory');
      this.grantSkillXp(player, 'exploration', 12);
      this.events.emit('chunk:discovered', { cx, cy });
    }

    if (!this.discoveredBiomeSet.has(player.currentBiome)) {
      this.discoveredBiomeSet.add(player.currentBiome);
      this.state.discoveredBiomes.push(player.currentBiome);
      this.grantXp(player, XP_REWARDS.NEW_BIOME, 'New Biome');
      this.grantSkillXp(player, 'exploration', 28);
      this.events.emit('biome:discovered', { biome: player.currentBiome });
      const biomeTitle = BIOME_DEFINITIONS[player.currentBiome]?.name ?? player.currentBiome;
      this.events.emit('ui:notify', {
        kind: 'discovery',
        title: `Discovered ${biomeTitle}`,
        subtitle: `+${XP_REWARDS.NEW_BIOME} XP`,
      });
    }

    const chunk = world.getChunkIfLoaded(cx, cy);
    if (chunk?.landmark && !chunk.landmark.discovered) {
      const lm = chunk.landmark;
      const dist = Math.hypot(player.wx - (lm.wx + 0.5), player.wy - (lm.wy + 0.5));
      if (dist <= 6.5 && !this.discoveredLandmarkSet.has(lm.uid)) {
        lm.discovered = true;
        chunk.modified = true;
        this.discoveredLandmarkSet.add(lm.uid);
        this.state.discoveredLandmarks.push(lm.uid);
        this.grantXp(player, XP_REWARDS.LANDMARK, lm.name);
        this.grantSkillXp(player, 'exploration', 35);
        this.events.emit('landmark:discovered', { landmark: lm });
        this.events.emit('ui:notify', {
          kind: 'discovery',
          title: `Landmark Found: ${lm.name}`,
          subtitle: `+${XP_REWARDS.LANDMARK} XP`,
        });
      }
    }
  }

  recordGather(player: PlayerState, nodeKind?: string): void {
    this.state.totalGathered += 1;
    this.grantXp(player, XP_REWARDS.GATHER, 'Gathering');
    if (nodeKind) {
      if (nodeKind.includes('tree') || nodeKind === 'hollow_log' || nodeKind === 'snow_spruce') {
        this.grantSkillXp(player, 'woodcutting', 10);
      } else if (nodeKind.includes('boulder') || nodeKind.includes('vein') || nodeKind.includes('rock') || nodeKind === 'ice_crystal' || nodeKind === 'clay_deposit') {
        this.grantSkillXp(player, 'mining', 12);
      } else {
        this.grantSkillXp(player, 'foraging', 8);
      }
    }
  }

  recordCraft(player: PlayerState, category?: string, station?: string): void {
    this.state.totalCrafted += 1;
    this.grantXp(player, XP_REWARDS.CRAFT, 'Crafting');
    if (station === 'loom' || category === 'clothing') {
      this.grantSkillXp(player, 'tailoring', 18);
    } else if (station === 'campfire' || category === 'survival') {
      this.grantSkillXp(player, 'cooking', 14);
    } else if (station === 'furnace' || station === 'anvil') {
      this.grantSkillXp(player, 'mining', 15);
    }
  }

  recordFish(player: PlayerState): void {
    this.grantXp(player, XP_REWARDS.FISH, 'Fishing');
    this.grantSkillXp(player, 'foraging', 14);
  }

  recordCrop(player: PlayerState): void {
    this.grantXp(player, XP_REWARDS.HARVEST_CROP, 'Harvest');
    this.grantSkillXp(player, 'farming', 16);
  }

  recordBuild(): void {
    this.state.totalBuilt += 1;
  }

  recordNightSurvived(player: PlayerState): void {
    player.nightsSurvived += 1;
    this.grantXp(player, XP_REWARDS.SURVIVE_NIGHT, 'Night Survived');
    this.events.emit('ui:notify', {
      kind: 'discovery',
      title: `Dawn of Day ${player.nightsSurvived + 1}`,
      subtitle: `+${XP_REWARDS.SURVIVE_NIGHT} XP for surviving the night`,
    });
  }

  recordBeaconActivated(player: PlayerState, uid: string): void {
    if (!this.activatedBeaconSet.has(uid)) {
      this.activatedBeaconSet.add(uid);
      this.state.activatedBeacons.push(uid);
      this.grantXp(player, XP_REWARDS.ACTIVATE_BEACON, 'Beacon Activated');
    }
  }
}
