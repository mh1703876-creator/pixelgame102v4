import { BASE_INTERACTION_RANGE } from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { STRUCTURE_DEFINITIONS } from '../config/structures';
import { EventBus } from '../core/EventBus';
import {
  CropKind,
  FacingDirection,
  InteractionTarget,
  ItemId,
  PlayerState,
  ResourceNode,
  TileId,
  VillagerEntity,
  WildlifeEntity,
  WorldStructure,
} from '../core/Types';
import { NODE_SPECS } from '../entities/ResourceNode';
import { WILDLIFE_SPECS } from '../entities/Wildlife';
import { clamp, dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { WorldQueries } from '../world/WorldQueries';
import { BuildingSystem } from './BuildingSystem';
import { CampfireSystem } from './CampfireSystem';
import { GatheringSystem } from './GatheringSystem';
import { InteriorSystem } from './InteriorSystem';
import { InventorySystem } from './InventorySystem';
import { WildlifeSystem } from './WildlifeSystem';

const FACING_STEP: Record<FacingDirection, [number, number]> = {
  N: [-1, -1],
  NE: [0, -1],
  E: [1, -1],
  SE: [1, 0],
  S: [1, 1],
  SW: [0, 1],
  W: [-1, 1],
  NW: [-1, 0],
};

export class InteractionSystem {
  constructor(
    private readonly world: WorldManager,
    private readonly queries: WorldQueries,
    private readonly inventory: InventorySystem,
    private readonly gathering: GatheringSystem,
    private readonly building: BuildingSystem,
    private readonly campfireSystem: CampfireSystem,
    private readonly interiorSystem: InteriorSystem,
    private readonly wildlifeSystem: WildlifeSystem,
    private readonly events: EventBus
  ) {}

  findTarget(player: PlayerState): InteractionTarget | null {
    if (this.building.preview.active) {
      return {
        kind: 'build',
        label: this.building.preview.valid ? 'Place' : 'Blocked',
        secondaryKind: 'none',
        secondaryLabel: 'Rotate',
        wx: this.building.preview.tx + 0.5,
        wy: this.building.preview.ty + 0.5,
        distance: 1,
      };
    }

    if (this.interiorSystem.isInside) {
      return this.interiorSystem.findInteriorTarget();
    }

    let best: InteractionTarget | null = null;
    let bestScore = Infinity;

    for (const npc of this.world.villagers) {
      const d = dist2D(player.wx, player.wy, npc.wx, npc.wy);
      if (d <= BASE_INTERACTION_RANGE + 0.35 && d - 0.1 < bestScore) {
        bestScore = d - 0.1;
        best = this.makeVillagerTarget(npc, d);
      }
    }

    const structs = this.world.queryStructures(player.wx, player.wy, BASE_INTERACTION_RANGE + 0.25);
    for (const s of structs) {
      if (
        s.kind === 'floor' ||
        s.kind === 'dock' ||
        s.kind === 'stone_bridge' ||
        s.kind === 'wall' ||
        s.kind === 'stone_wall' ||
        s.kind === 'village_house' ||
        s.kind === 'village_stall' ||
        s.kind === 'village_lamp'
      ) {
        continue;
      }
      if (s.kind === 'farm' && (s.growthTimer ?? 0) > 0) {
        if (player.equippedTool === 'watering_can' && !s.watered) {
          // Allow watering growing crop
        } else {
          continue;
        }
      }
      const d = dist2D(player.wx, player.wy, s.wx, s.wy);
      if (d > BASE_INTERACTION_RANGE + 0.25) continue;
      if (d < bestScore) {
        bestScore = d;
        best = this.makeStructureTarget(player, s, d);
      }
    }

    for (const lm of this.world.landmarks.values()) {
      if (lm.looted) continue;
      const d = dist2D(player.wx, player.wy, lm.wx + 0.5, lm.wy + 0.5);
      if (d <= BASE_INTERACTION_RANGE + 0.45 && d < bestScore) {
        bestScore = d;
        best = {
          kind: 'landmark',
          label: 'Explore',
          wx: lm.wx + 0.5,
          wy: lm.wy + 0.5,
          landmarkUid: lm.uid,
          distance: d,
        };
      }
    }

    const nodes = this.world.queryNodes(player.wx, player.wy, BASE_INTERACTION_RANGE);
    for (const n of nodes) {
      if (!n.harvestable) continue;
      const d = dist2D(player.wx, player.wy, n.wx, n.wy);
      if (d > BASE_INTERACTION_RANGE) continue;
      const score = d + 0.06;
      if (score < bestScore) {
        bestScore = score;
        best = this.makeNodeTarget(player, n, d);
      }
    }

    for (const animal of this.wildlifeSystem.entities) {
      const d = dist2D(player.wx, player.wy, animal.wx, animal.wy);
      if (d <= BASE_INTERACTION_RANGE && d + 0.12 < bestScore) {
        bestScore = d + 0.12;
        best = this.makeAnimalTarget(animal, d);
      }
    }

    if (best) return best;

    // Water checks: Fishing if holding a Fishing Rod, else Drink / Fill Bottles (or secondary Fish if rod is in hand slots)
    const water = this.queries.findNearestWaterTile(player.wx, player.wy, BASE_INTERACTION_RANGE + 0.85);
    if (water) {
      const hasRodInHand =
        player.equippedTool === 'rod' || this.inventory.findToolSlotInHotbar(player.inventory, 'rod') >= 0;
      if (player.equippedTool === 'rod') {
        return {
          kind: 'fish',
          label: 'Cast Line',
          secondaryKind: 'drink',
          secondaryLabel: 'Drink',
          wx: water.tx + 0.5,
          wy: water.ty + 0.5,
          distance: water.dist,
        };
      }
      const hasEmptyBottle = this.inventory.hasItems(player.inventory, 'empty_bottle', 1);
      return {
        kind: 'drink',
        label: 'Drink',
        secondaryKind: hasRodInHand ? 'fish' : hasEmptyBottle ? 'fill_bottle' : undefined,
        secondaryLabel: hasRodInHand ? 'Fish' : hasEmptyBottle ? 'Fill' : undefined,
        wx: water.tx + 0.5,
        wy: water.ty + 0.5,
        distance: water.dist,
      };
    }

    // Selected hand tool special actions (Hoe tilling)
    if (player.equippedTool === 'hoe') {
      const [ox, oy] = FACING_STEP[player.facing];
      const tx = Math.floor(player.wx + ox * 0.9);
      const ty = Math.floor(player.wy + oy * 0.9);
      const tile = this.world.getTileAt(tx, ty);
      if (
        tile === TileId.GRASS ||
        tile === TileId.JUNGLE_GRASS ||
        tile === TileId.SAVANNA_GRASS ||
        tile === TileId.FLOWER_MEADOW ||
        tile === TileId.SWAMP_MUD ||
        tile === TileId.OVERGROWN_TURF
      ) {
        return {
          kind: 'farm',
          label: 'Till Soil',
          wx: tx + 0.5,
          wy: ty + 0.5,
          distance: 1,
        };
      }
    }

    // Selected hand slot consumable
    const selected = player.inventory.slots[player.inventory.selectedHotbarIndex];
    if (selected?.itemId) {
      const def = ITEM_DEFINITIONS[selected.itemId];
      if (selected.itemId === 'water_container' && (selected.charges ?? 0) > 0) {
        return {
          kind: 'eat',
          label: 'Sip',
          wx: player.wx,
          wy: player.wy,
          distance: 0,
        };
      }
      if (selected.itemId === 'water_bottle' || selected.itemId === 'milk_bottle') {
        return {
          kind: 'eat',
          label: 'Drink',
          wx: player.wx,
          wy: player.wy,
          distance: 0,
        };
      }
      if (def.category === 'food') {
        return {
          kind: 'eat',
          label: 'Eat',
          wx: player.wx,
          wy: player.wy,
          distance: 0,
        };
      }
    }

    return null;
  }

  private makeVillagerTarget(npc: VillagerEntity, dist: number): InteractionTarget {
    return {
      kind: 'talk',
      label: 'Talk',
      wx: npc.wx,
      wy: npc.wy,
      villagerUid: npc.uid,
      distance: dist,
    };
  }

  private makeAnimalTarget(animal: WildlifeEntity, dist: number): InteractionTarget {
    const spec = WILDLIFE_SPECS[animal.kind];
    return {
      kind: 'animal',
      label: spec.interactLabel ?? 'Interact',
      wx: animal.wx,
      wy: animal.wy,
      wildlifeUid: animal.uid,
      distance: dist,
    };
  }

  private makeNodeTarget(player: PlayerState, node: ResourceNode, dist: number): InteractionTarget {
    const spec = NODE_SPECS[node.kind];
    let kind: InteractionTarget['kind'] = 'gather';
    let label = 'Gather';
    let secondaryKind: InteractionTarget['secondaryKind'];
    let secondaryLabel: string | undefined;

    if (spec.isTree || node.kind === 'cactus') {
      const hasAxeEquippedOrHand =
        player.equippedTool === 'axe' || this.inventory.findToolSlotInHotbar(player.inventory, 'axe') >= 0;

      if (spec.handFruitItem && node.fruitReady) {
        if (hasAxeEquippedOrHand) {
          kind = 'chop';
          label = 'Chop';
          secondaryKind = 'pick_fruit';
          secondaryLabel = 'Pick';
        } else {
          kind = 'pick_fruit';
          label = 'Pick';
        }
      } else {
        kind = 'chop';
        label = 'Chop';
      }
    } else if (spec.isRock) {
      kind = 'mine';
      label = 'Mine';
    }

    return {
      kind,
      label,
      secondaryKind,
      secondaryLabel,
      wx: node.wx,
      wy: node.wy,
      nodeUid: node.uid,
      distance: dist,
    };
  }

  private makeStructureTarget(player: PlayerState, s: WorldStructure, dist: number): InteractionTarget {
    switch (s.kind) {
      case 'campfire':
        return {
          kind: 'campfire',
          label: s.isActive ? 'Campfire' : 'Light Fire',
          wx: s.wx,
          wy: s.wy,
          structureUid: s.uid,
          distance: dist,
        };
      case 'tent':
        return { kind: 'tent', label: 'Enter Tent', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'cottage':
        return { kind: 'tent', label: 'Enter Cottage', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'chest':
        return { kind: 'chest', label: 'Chest', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'workbench':
        return { kind: 'workbench', label: 'Craft', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'furnace':
      case 'anvil':
      case 'loom':
      case 'carpenter':
      case 'windmill':
        return {
          kind: 'station',
          label: STRUCTURE_DEFINITIONS[s.kind].interactLabel,
          wx: s.wx,
          wy: s.wy,
          structureUid: s.uid,
          distance: dist,
        };
      case 'wardrobe':
        return { kind: 'wardrobe', label: 'Wardrobe', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'signpost':
        return { kind: 'signpost', label: 'Edit Sign', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'waystone':
        return { kind: 'waystone', label: 'Fast Travel', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'rain_barrel':
        return { kind: 'rain_barrel', label: 'Rain Water', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'composter':
        return { kind: 'composter', label: 'Compost', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'beacon':
        return { kind: 'beacon', label: s.isActive ? 'Beacon' : 'Ignite', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'shelter':
        return { kind: 'shelter', label: 'Rest', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'farm':
        return {
          kind: 'farm',
          label: (s.growthTimer ?? 0) > 0 ? 'Water Crop' : 'Harvest',
          wx: s.wx,
          wy: s.wy,
          structureUid: s.uid,
          distance: dist,
        };
      case 'lantern':
      case 'stone_lantern':
        return { kind: 'shelter', label: s.isActive ? 'Dim' : 'Light', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'wooden_crate':
        return { kind: 'chest', label: 'Open Crate', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'clay_pot':
        return { kind: 'chest', label: 'Open Jar', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'stone_statue':
        return { kind: 'shelter', label: 'Blessing', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'koi_pond':
        return {
          kind: 'shelter',
          label: 'Admire Koi',
          secondaryKind: player.equippedTool === 'rod' ? 'fish' : undefined,
          secondaryLabel: player.equippedTool === 'rod' ? 'Cast Line' : undefined,
          wx: s.wx,
          wy: s.wy,
          structureUid: s.uid,
          distance: dist,
        };
      case 'gazebo':
        return { kind: 'shelter', label: 'Rest Gazebo', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'chicken_coop':
        return { kind: 'chest', label: (s.passiveTimer ?? 0) <= 0 ? 'Collect Eggs' : 'Coop', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'livestock_barn':
        return { kind: 'chest', label: (s.passiveTimer ?? 0) <= 0 ? 'Collect Goods' : 'Barn', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'beehive':
        return { kind: 'chest', label: (s.passiveTimer ?? 0) <= 0 ? 'Harvest Honey' : 'Hive', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'birdhouse':
        return { kind: 'chest', label: (s.passiveTimer ?? 0) <= 0 ? 'Check Nest' : 'Birdhouse', wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'scarecrow':
      case 'ruined_pillar':
        return { kind: 'signpost', label: STRUCTURE_DEFINITIONS[s.kind].interactLabel, wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
      case 'village_well': {
        const hasBottle = this.inventory.hasItems(player.inventory, 'empty_bottle', 1);
        return {
          kind: 'drink',
          label: 'Well Water',
          secondaryKind: hasBottle ? 'fill_bottle' : undefined,
          secondaryLabel: hasBottle ? 'Fill' : undefined,
          wx: s.wx,
          wy: s.wy,
          structureUid: s.uid,
          distance: dist,
        };
      }
      default:
        return { kind: 'none', label: STRUCTURE_DEFINITIONS[s.kind].name, wx: s.wx, wy: s.wy, structureUid: s.uid, distance: dist };
    }
  }

  executePrimaryAction(
    player: PlayerState,
    gatheringBonus = 0,
    worldTimeObj?: { worldTime: number; dayCount: number }
  ): boolean {
    if (player.deathTimer > 0) return false;

    if (this.building.preview.active) {
      return this.building.confirmPlacement(player);
    }

    if (this.interiorSystem.isInside && worldTimeObj) {
      return this.interiorSystem.interactInterior(player, worldTimeObj);
    }

    const target = player.interactionTarget ?? this.findTarget(player);
    if (!target || target.kind === 'none') return false;

    if (target.kind === 'talk' && target.villagerUid) {
      this.events.emit('audio:play', { sound: 'npc_talk' });
      this.events.emit('ui:openPanel', { panel: 'trade', villagerUid: target.villagerUid });
      return true;
    }

    if (target.kind === 'animal' && target.wildlifeUid) {
      return this.wildlifeSystem.interactWithAnimal(player, target.wildlifeUid);
    }

    if (target.kind === 'fish') {
      return this.gathering.castFishingRod(player, Math.floor(target.wx), Math.floor(target.wy));
    }

    if (target.kind === 'farm' && !target.structureUid) {
      // Hoe till ground
      const tx = Math.floor(target.wx);
      const ty = Math.floor(target.wy);
      this.world.setTileAt(tx, ty, TileId.FARMLAND);
      this.inventory.damageSelectedTool(player, 1);
      this.gathering.spawnParticles(tx + 0.5, ty + 0.5, 'chip', '#6f4c30', 6);
      this.events.emit('audio:play', { sound: 'hoe' });
      this.events.emit('ui:notify', { kind: 'info', title: 'Tilled Farmland' });
      return true;
    }

    if (target.nodeUid) {
      const nodes = this.world.queryNodes(target.wx, target.wy, 1.0);
      const node = nodes.find((n) => n.uid === target.nodeUid);
      if (node) {
        if (target.kind === 'pick_fruit') {
          return this.gathering.pickFruitFromTree(player, node);
        }
        return this.gathering.hitNode(player, node, gatheringBonus);
      }
    }

    if (target.kind === 'drink') {
      return this.executeDrink(player);
    }

    if (target.structureUid) {
      const struct = this.world.structures.get(target.structureUid);
      if (struct) {
        return this.interactWithStructure(player, struct);
      }
    }

    if (target.landmarkUid) {
      const lm = this.world.landmarks.get(target.landmarkUid);
      if (lm && !lm.looted) {
        lm.looted = true;
        this.gathering.spawnDrop('wood_log', 3, lm.wx + 0.5, lm.wy + 0.5, 1);
        this.gathering.spawnDrop('stone', 3, lm.wx + 0.5, lm.wy + 0.5, 2);
        this.gathering.spawnDrop('copper_ore', 2, lm.wx + 0.5, lm.wy + 0.5, 3);
        this.gathering.spawnDrop('cooked_berry', 2, lm.wx + 0.5, lm.wy + 0.5, 4);
        this.gathering.spawnDrop('empty_bottle', 1, lm.wx + 0.5, lm.wy + 0.5, 5);
        this.events.emit('audio:play', { sound: 'pickup' });
        this.events.emit('ui:notify', {
          kind: 'discovery',
          title: `Looted ${lm.name}`,
          subtitle: 'Supplies & ores scattered nearby',
        });
        return true;
      }
    }

    if (target.kind === 'eat') {
      const res = this.inventory.useSlotItem(player, player.inventory.selectedHotbarIndex);
      if (res.used && res.message) {
        this.events.emit('ui:notify', { kind: 'info', title: res.message });
      } else if (res.message) {
        this.events.emit('ui:notify', { kind: 'warning', title: res.message });
      }
      return res.used;
    }

    return false;
  }

  executeSecondaryAction(player: PlayerState): boolean {
    if (player.deathTimer > 0) return false;
    if (this.building.preview.active) {
      this.building.rotatePreview();
      return true;
    }

    const target = player.interactionTarget ?? this.findTarget(player);
    if (!target || !target.secondaryKind || target.secondaryKind === 'none') return false;

    if (target.secondaryKind === 'fish') {
      return this.gathering.castFishingRod(player, Math.floor(target.wx), Math.floor(target.wy));
    }

    if (target.secondaryKind === 'drink') {
      return this.executeDrink(player);
    }

    if (target.secondaryKind === 'pick_fruit' && target.nodeUid) {
      const nodes = this.world.queryNodes(target.wx, target.wy, 1.0);
      const node = nodes.find((n) => n.uid === target.nodeUid);
      if (node) {
        return this.gathering.pickFruitFromTree(player, node);
      }
    }

    if (target.secondaryKind === 'fill_bottle') {
      const count = this.inventory.fillEmptyBottles(player.inventory, 4);
      if (count > 0) {
        this.events.emit('audio:play', { sound: 'bottle_fill' });
        this.events.emit('ui:notify', {
          kind: 'pickup',
          title: `Filled ${count} Water Bottle${count > 1 ? 's' : ''}`,
        });
        return true;
      }
    }

    return false;
  }

  private executeDrink(player: PlayerState): boolean {
    player.stats.thirst = clamp(player.stats.thirst + 36, 0, player.stats.maxThirst);
    const refilled = this.inventory.refillWaterContainers(player.inventory);
    const filledBottles = this.inventory.fillEmptyBottles(player.inventory, 2);
    this.events.emit('audio:play', { sound: filledBottles > 0 ? 'bottle_fill' : 'water' });
    this.events.emit('ui:notify', {
      kind: 'info',
      title:
        filledBottles > 0
          ? `Drank & Filled ${filledBottles} Bottle${filledBottles > 1 ? 's' : ''}`
          : refilled
            ? 'Hydrated & Refilled Waterskin'
            : 'Drank Fresh Water',
    });
    return true;
  }

  private interactWithStructure(player: PlayerState, s: WorldStructure): boolean {
    this.events.emit('structure:interacted', { kind: s.kind, uid: s.uid });

    switch (s.kind) {
      case 'campfire': {
        this.campfireSystem.ensureSlots(s);
        if (!s.isActive && s.fuel <= 0) {
          this.campfireSystem.refuel(player, s, 'wood_log') || this.campfireSystem.refuel(player, s, 'stick');
        }
        this.events.emit('ui:openPanel', { panel: 'campfire', campfireUid: s.uid });
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      }
      case 'tent':
      case 'cottage':
        return this.interiorSystem.enterTent(player, s.uid);
      case 'chest':
        this.events.emit('ui:openPanel', { panel: 'chest', chestUid: s.uid });
        this.events.emit('audio:play', { sound: 'chest_open' });
        return true;
      case 'workbench':
        this.events.emit('ui:openPanel', { panel: 'crafting', station: 'workbench' });
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      case 'furnace':
      case 'anvil':
      case 'loom':
      case 'carpenter':
      case 'windmill':
        this.events.emit('ui:openPanel', { panel: 'crafting', station: s.kind });
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      case 'wardrobe':
        this.events.emit('ui:openPanel', { panel: 'wardrobe' });
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      case 'signpost':
        this.events.emit('ui:openPanel', { panel: 'signpost', structureUid: s.uid });
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      case 'waystone':
        this.events.emit('ui:openPanel', { panel: 'waystone', structureUid: s.uid });
        this.events.emit('audio:play', { sound: 'waystone' });
        return true;
      case 'rain_barrel':
        return this.executeDrink(player);
      case 'composter': {
        if (!this.inventory.consumeItem(player.inventory, 'fiber', 4)) {
          this.events.emit('ui:notify', {
            kind: 'info',
            title: 'Need 4 Plant Fiber',
            subtitle: 'Add 4 Fiber to compost rich seeds',
          });
          return false;
        }
        const seedPool: ItemId[] = ['wheat_seed', 'carrot_seed', 'pumpkin_seed', 'berry_seed', 'cotton_seed'];
        const seed = seedPool[Math.floor(Math.random() * seedPool.length)];
        this.gathering.spawnDrop(seed, 2, s.wx, s.wy, 17);
        this.events.emit('audio:play', { sound: 'gather' });
        this.events.emit('ui:notify', {
          kind: 'pickup',
          title: `Composted +2 ${ITEM_DEFINITIONS[seed].name}`,
        });
        return true;
      }
      case 'beacon': {
        if (!s.isActive) {
          s.isActive = true;
          player.respawnWx = s.wx;
          player.respawnWy = s.wy + 1.0;
          this.gathering.spawnParticles(s.wx, s.wy, 'levelup', '#66f0ff', 14);
          this.events.emit('beacon:activated', { uid: s.uid, wx: s.wx, wy: s.wy });
          this.events.emit('audio:play', { sound: 'levelup' });
          this.events.emit('ui:notify', {
            kind: 'discovery',
            title: 'Frontier Beacon Activated!',
            subtitle: 'Respawn point & map waypoint set',
          });
        } else {
          player.respawnWx = s.wx;
          player.respawnWy = s.wy + 1.0;
          this.events.emit('ui:notify', { kind: 'info', title: 'Beacon Respawn Linked' });
        }
        return true;
      }
      case 'shelter': {
        player.stats.warmth = clamp(player.stats.warmth + 25, 0, player.stats.maxWarmth);
        player.stats.sleep = clamp(player.stats.sleep + 18, 0, player.stats.maxSleep);
        player.stats.stamina = player.stats.maxStamina;
        player.respawnWx = s.wx;
        player.respawnWy = s.wy + 1.1;
        this.events.emit('ui:notify', {
          kind: 'info',
          title: 'Rested at Timber Shelter',
          subtitle: 'Warmth & +18 Energy restored',
        });
        return true;
      }
      case 'farm': {
        if ((s.growthTimer ?? 0) > 0) {
          if (player.equippedTool === 'watering_can' && !s.watered) {
            s.watered = true;
            this.gathering.spawnParticles(s.wx, s.wy, 'water', '#5ec2f0', 6);
            this.events.emit('audio:play', { sound: 'water' });
            this.events.emit('ui:notify', { kind: 'info', title: 'Watered Crop (2× Growth)' });
            return true;
          }
          return false;
        }
        const crop: CropKind = s.cropKind ?? 'berry';
        const harvestMap: Record<CropKind, { yieldItem: ItemId; seedItem: ItemId; count: number }> = {
          berry: { yieldItem: 'berry', seedItem: 'berry_seed', count: 3 },
          wheat: { yieldItem: 'wheat', seedItem: 'wheat_seed', count: 3 },
          carrot: { yieldItem: 'carrot', seedItem: 'carrot_seed', count: 2 },
          pumpkin: { yieldItem: 'pumpkin', seedItem: 'pumpkin_seed', count: 2 },
          cotton: { yieldItem: 'cotton', seedItem: 'cotton_seed', count: 3 },
        };
        const out = harvestMap[crop];
        s.growthTimer = 65;
        s.watered = false;
        this.gathering.spawnDrop(out.yieldItem, out.count, s.wx, s.wy, 1);
        if (Math.random() < 0.45) {
          this.gathering.spawnDrop(out.seedItem, 1, s.wx, s.wy, 2);
        }
        this.events.emit('crop:harvested', { crop });
        this.events.emit('audio:play', { sound: 'pickup' });
        return true;
      }
      case 'lantern':
      case 'stone_lantern':
        s.isActive = !s.isActive;
        this.events.emit('audio:play', { sound: 'ui' });
        return true;
      case 'wooden_crate':
      case 'clay_pot':
        if (!s.storage) {
          s.storage = Array.from({ length: s.kind === 'wooden_crate' ? 12 : 8 }, () => ({ itemId: null, count: 0 }));
        }
        this.events.emit('ui:openPanel', { panel: 'chest', chestUid: s.uid });
        this.events.emit('audio:play', { sound: 'chest_open' });
        return true;
      case 'stone_statue':
        player.stats.stamina = clamp(player.stats.stamina + 35, 0, player.stats.maxStamina);
        player.stats.sleep = clamp(player.stats.sleep + 12, 0, player.stats.maxSleep);
        player.stats.warmth = clamp(player.stats.warmth + 14, 0, player.stats.maxWarmth);
        this.gathering.spawnParticles(s.wx, s.wy, 'levelup', '#ffd875', 10);
        this.events.emit('audio:play', { sound: 'heal' });
        this.events.emit('ui:notify', {
          kind: 'discovery',
          title: 'Guardian Statue Blessing',
          subtitle: '+35 Stamina, +12 Energy & Warmth restored',
        });
        return true;
      case 'koi_pond':
        player.stats.sleep = clamp(player.stats.sleep + 10, 0, player.stats.maxSleep);
        player.stats.stamina = clamp(player.stats.stamina + 20, 0, player.stats.maxStamina);
        this.gathering.spawnParticles(s.wx, s.wy, 'water', '#6cd9ff', 6);
        this.events.emit('audio:play', { sound: 'water' });
        this.events.emit('ui:notify', {
          kind: 'info',
          title: 'Peaceful Koi Pond',
          subtitle: 'Watching the Koi swim restores calm focus (+10 Energy)',
        });
        return true;
      case 'gazebo':
        player.stats.warmth = clamp(player.stats.warmth + 22, 0, player.stats.maxWarmth);
        player.stats.sleep = clamp(player.stats.sleep + 22, 0, player.stats.maxSleep);
        player.stats.stamina = player.stats.maxStamina;
        this.events.emit('audio:play', { sound: 'heal' });
        this.events.emit('ui:notify', {
          kind: 'info',
          title: 'Rested in Garden Gazebo',
          subtitle: 'Storm shelter · +22 Energy & Full Stamina',
        });
        return true;
      case 'chicken_coop':
      case 'livestock_barn':
      case 'beehive':
      case 'birdhouse': {
        const rem = Math.ceil(s.passiveTimer ?? 0);
        if (rem > 0) {
          this.events.emit('ui:notify', {
            kind: 'info',
            title: `${STRUCTURE_DEFINITIONS[s.kind].name} Resting`,
            subtitle: `Next harvest ready in ${rem}s`,
          });
          return true;
        }
        if (s.kind === 'chicken_coop') {
          s.passiveTimer = 55;
          this.gathering.spawnDrop('egg', 2, s.wx, s.wy, 1);
          this.gathering.spawnDrop('feather', 1, s.wx, s.wy, 2);
          this.events.emit('ui:notify', { kind: 'pickup', title: 'Coop Harvest: +2 Eggs, +1 Feather' });
        } else if (s.kind === 'livestock_barn') {
          s.passiveTimer = 70;
          this.gathering.spawnDrop('wool', 2, s.wx, s.wy, 1);
          this.gathering.spawnDrop('milk_bottle', 1, s.wx, s.wy, 2);
          this.events.emit('ui:notify', { kind: 'pickup', title: 'Barn Harvest: +2 Wool, +1 Milk Bottle' });
        } else if (s.kind === 'beehive') {
          s.passiveTimer = 50;
          this.gathering.spawnDrop('honeycomb', 2, s.wx, s.wy, 1);
          this.events.emit('ui:notify', { kind: 'pickup', title: 'Apiary Harvest: +2 Golden Honeycomb' });
        } else {
          s.passiveTimer = 45;
          this.gathering.spawnDrop('feather', 2, s.wx, s.wy, 1);
          this.events.emit('ui:notify', { kind: 'pickup', title: 'Birdhouse: +2 Soft Feathers' });
        }
        this.events.emit('audio:play', { sound: 'pickup' });
        return true;
      }
      case 'scarecrow':
        this.events.emit('ui:notify', {
          kind: 'info',
          title: 'Garden Scarecrow Active',
          subtitle: 'Boosts growth of all nearby crop plots by +65%',
        });
        return true;
      case 'ruined_pillar':
        this.events.emit('ui:notify', {
          kind: 'info',
          title: 'Ancient Stone Pillar',
          subtitle: 'Carved runes mark an ancient frontier sanctuary',
        });
        return true;
      default:
        return false;
    }
  }

  getNodeDisplayName(node: ResourceNode): string {
    return NODE_SPECS[node.kind].name;
  }
}
