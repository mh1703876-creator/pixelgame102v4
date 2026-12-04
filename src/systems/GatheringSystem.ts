import {
  BASE_PICKUP_RANGE,
  STAMINA_SWING_COST,
  TOOL_COOLDOWN_SECONDS,
} from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { doesToolSatisfyNode, TOOL_REQUIREMENTS } from '../config/tools';
import { EventBus } from '../core/EventBus';
import { ObjectPool } from '../core/ObjectPool';
import { DroppedItem, ItemId, Particle, PlayerState, ResourceNode } from '../core/Types';
import { NODE_SPECS } from '../entities/ResourceNode';
import { hashFloat } from '../utils/Hash';
import { clamp, dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { InventorySystem } from './InventorySystem';

export class GatheringSystem {
  public hitStopTimer = 0;
  private backpackFullWarnTimer = 0;

  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly dropPool: ObjectPool<DroppedItem>,
    private readonly particlePool: ObjectPool<Particle>,
    private readonly events: EventBus,
    private readonly onHitImpact: () => void
  ) {}

  private getSelectedToolTier(player: PlayerState): number {
    const slot = player.inventory.slots[player.inventory.selectedHotbarIndex];
    if (!slot?.itemId) return 0;
    return ITEM_DEFINITIONS[slot.itemId]?.toolTier ?? 1;
  }

  getDamageForNode(player: PlayerState, node: ResourceNode, gatheringBonus = 0): number {
    let base = 1;
    const tier = this.getSelectedToolTier(player);
    const tierDmg = tier >= 3 ? 6 : tier === 2 ? 4 : 3;
    const spec = NODE_SPECS[node.kind];

    if (player.equippedTool === 'axe' && (spec.isTree || node.kind === 'cactus' || node.kind === 'hollow_log')) {
      const woodLevel = player.skills?.woodcutting?.level ?? 1;
      base = tierDmg + Math.floor((woodLevel - 1) * 0.4);
    } else if (player.equippedTool === 'pickaxe' && spec.isRock) {
      const mineLevel = player.skills?.mining?.level ?? 1;
      base = tierDmg + Math.floor((mineLevel - 1) * 0.4);
    } else {
      const forageLevel = player.skills?.foraging?.level ?? 1;
      base = 1 + Math.floor((forageLevel - 1) * 0.25);
    }

    let buffBonus = 0;
    for (const buff of player.buffs ?? []) {
      if (buff.kind === 'gather') buffBonus += buff.multiplier;
    }

    return Math.max(1, base + Math.floor(gatheringBonus + buffBonus));
  }

  /**
   * Auto-detects required tool in 8 hand slots or guides the player if in backpack.
   */
  resolveToolForNode(player: PlayerState, node: ResourceNode): { ok: boolean; reason?: string; autoSwitched?: boolean } {
    const req = TOOL_REQUIREMENTS[node.kind];
    const minTier = req.minToolTier ?? 1;
    const currentTier = this.getSelectedToolTier(player);

    if (req.requiredTool === 'none' || doesToolSatisfyNode(player.equippedTool, node.kind, currentTier)) {
      return { ok: true };
    }

    // Check 8 hand slots for matching tool with sufficient tier
    let bestHandIdx = -1;
    let bestTier = 0;
    for (let i = 0; i < player.inventory.hotbarSize && i < player.inventory.slots.length; i++) {
      const itemId = player.inventory.slots[i]?.itemId;
      if (!itemId) continue;
      const def = ITEM_DEFINITIONS[itemId];
      if (def.toolKind === req.requiredTool && (def.toolTier ?? 1) > bestTier) {
        bestTier = def.toolTier ?? 1;
        bestHandIdx = i;
      }
    }

    if (bestHandIdx >= 0 && bestTier >= minTier) {
      this.inventory.selectHotbar(player, bestHandIdx);
      this.events.emit('audio:play', { sound: 'ui' });
      return { ok: true, autoSwitched: true };
    }

    const bagIdx = this.inventory.findToolSlotInBackpack(player.inventory, req.requiredTool);
    if (bagIdx >= 0) {
      const toolItem = player.inventory.slots[bagIdx]?.itemId;
      const toolName = toolItem ? ITEM_DEFINITIONS[toolItem].name : req.requiredTool;
      return {
        ok: false,
        reason: `Move ${toolName} from Backpack to Hand Slot`,
      };
    }

    if (req.allowBareHandsDestruction) {
      return { ok: true };
    }

    return { ok: false, reason: req.toolMismatchMessage };
  }

  private recordFloraDiscovery(player: PlayerState, kind: string): void {
    if (!player.discoveredFlora) player.discoveredFlora = [];
    if (!player.discoveredFlora.includes(kind)) {
      player.discoveredFlora.push(kind);
    }
  }

  pickFruitFromTree(player: PlayerState, node: ResourceNode): boolean {
    const spec = NODE_SPECS[node.kind];
    if (!node.harvestable || !spec.handFruitItem || !node.fruitReady || player.actionCooldown > 0) {
      return false;
    }
    node.fruitReady = false;
    node.fruitRegrowTimer = spec.handFruitRegrowSeconds ?? 85;
    node.shakeTimer = 0.22;
    player.actionCooldown = TOOL_COOLDOWN_SECONDS;
    player.actionTimer = 0.2;
    this.world.markNodeModified(node);
    this.recordFloraDiscovery(player, node.kind);

    const dropCount = node.kind === 'berry_tree' || node.kind === 'banana_tree' ? 2 : 1 + (Math.round(node.wx + node.wy) & 1);
    for (let i = 0; i < dropCount; i++) {
      this.spawnDrop(spec.handFruitItem, 1, node.wx, node.wy, 40 + i);
    }
    this.spawnParticles(node.wx, node.wy, 'leaf', '#68b85c', 5);
    this.events.emit('audio:play', { sound: 'gather' });
    this.events.emit('ui:notify', {
      kind: 'pickup',
      title: `Picked ${ITEM_DEFINITIONS[spec.handFruitItem].name}`,
      subtitle: 'Tree remains intact for future harvests',
    });
    return true;
  }

  hitNode(player: PlayerState, node: ResourceNode, gatheringBonus = 0): boolean {
    if (!node.harvestable || player.actionCooldown > 0) return false;
    if (player.stats.stamina < 2) {
      this.events.emit('ui:notify', { kind: 'warning', title: 'Too exhausted to swing' });
      return false;
    }

    const spec = NODE_SPECS[node.kind];
    if (
      spec.handFruitItem &&
      node.fruitReady &&
      player.equippedTool !== 'axe' &&
      this.inventory.findToolSlotInHotbar(player.inventory, 'axe') < 0
    ) {
      return this.pickFruitFromTree(player, node);
    }

    const toolCheck = this.resolveToolForNode(player, node);
    if (!toolCheck.ok) {
      player.actionCooldown = 0.22;
      node.shakeTimer = 0.1;
      this.events.emit('audio:play', { sound: 'ui' });
      this.events.emit('ui:notify', {
        kind: 'warning',
        title: `Need ${TOOL_REQUIREMENTS[node.kind].requiredTool === 'axe' ? 'Axe' : 'Stronger Pickaxe'}`,
        subtitle: toolCheck.reason,
      });
      return false;
    }

    player.stats.stamina = clamp(player.stats.stamina - STAMINA_SWING_COST, 0, player.stats.maxStamina);
    player.actionCooldown = TOOL_COOLDOWN_SECONDS;
    player.actionTimer = 0.22;

    const dmg = this.getDamageForNode(player, node, gatheringBonus);
    node.hp = Math.max(0, node.hp - dmg);
    node.shakeTimer = 0.24;
    node.flashTimer = 0.12;
    this.hitStopTimer = 0.04;
    this.world.markNodeModified(node);

    this.onHitImpact();
    this.spawnHitParticles(node);

    if (node.hp > 0 && spec.isTree && hashFloat(this.world.seed, Math.round(node.wx * 10), Math.round(node.wy * 10), node.hp) < 0.42) {
      this.spawnDrop('stick', 1, node.wx, node.wy, node.hp + 12);
    }

    if (player.equippedTool === 'axe' || player.equippedTool === 'pickaxe') {
      this.inventory.damageSelectedTool(player, 1);
    }

    this.events.emit('resource:hit', {
      kind: node.kind,
      wx: node.wx,
      wy: node.wy,
      tool: player.equippedTool,
    });

    const sound = spec.isRock
      ? (node.hp <= 0 ? 'rock_crack' : 'mine')
      : spec.isTree
        ? (node.hp <= 0 ? 'tree_fall' : 'chop')
        : 'gather';
    this.events.emit('audio:play', { sound });

    if (node.hp <= 0) {
      this.recordFloraDiscovery(player, node.kind);
      this.destroyNode(node);
    }

    return true;
  }

  castFishingRod(player: PlayerState, waterTx: number, waterTy: number): boolean {
    if (player.actionCooldown > 0) return false;
    if (player.stats.stamina < 6) {
      this.events.emit('ui:notify', { kind: 'warning', title: 'Too tired to cast line' });
      return false;
    }

    if (player.equippedTool !== 'rod') {
      const rodSlot = this.inventory.findToolSlotInHotbar(player.inventory, 'rod');
      if (rodSlot >= 0) {
        this.inventory.selectHotbar(player, rodSlot);
      } else {
        this.events.emit('ui:notify', {
          kind: 'warning',
          title: 'Need Fishing Rod',
          subtitle: 'Craft a Fishing Rod or place it in Hand Slots',
        });
        return false;
      }
    }

    player.stats.stamina = clamp(player.stats.stamina - 6, 0, player.stats.maxStamina);
    player.actionCooldown = 0.72;
    player.actionTimer = 0.55;
    player.animState = 'fish';

    this.events.emit('audio:play', { sound: 'fish_cast' });
    this.spawnParticles(waterTx + 0.5, waterTy + 0.5, 'bubble', '#93e5ff', 7);

    // Determine catch based on biome + luck buff
    const biome = player.currentBiome;
    const roll = Math.random();
    let caught: ItemId = 'raw_trout';
    if (biome === 'JUNGLE' || biome === 'SWAMP') {
      if (roll < 0.14) caught = 'golden_koi';
      else if (roll < 0.6) caught = 'raw_piranha';
      else caught = 'raw_perch';
    } else if (biome === 'SNOW' || biome === 'TAIGA') {
      caught = roll < 0.1 ? 'golden_koi' : 'raw_trout';
    } else {
      if (roll < 0.11) caught = 'golden_koi';
      else if (roll < 0.56) caught = 'raw_perch';
      else caught = 'raw_trout';
    }

    if (!player.discoveredFish) player.discoveredFish = [];
    const isNew = !player.discoveredFish.includes(caught);
    if (isNew) player.discoveredFish.push(caught);

    this.inventory.damageSelectedTool(player, 1);
    this.spawnDrop(caught, 1, player.wx, player.wy, Math.floor(Math.random() * 999));
    this.events.emit('audio:play', { sound: 'fish_catch' });
    this.events.emit('fish:caught', { itemId: caught, biome });
    this.events.emit('ui:notify', {
      kind: isNew ? 'discovery' : 'pickup',
      title: isNew ? `New Catch: ${ITEM_DEFINITIONS[caught].name}!` : `Caught ${ITEM_DEFINITIONS[caught].name}`,
      subtitle: isNew ? 'Logged in Frontier Journal' : undefined,
    });
    return true;
  }

  private destroyNode(node: ResourceNode): void {
    const spec = NODE_SPECS[node.kind];
    node.harvestable = false;
    node.hp = 0;
    node.regrowTimer = spec.regrowSeconds;
    if (spec.isTree) {
      node.fallTimer = 0.42;
      this.spawnParticles(node.wx, node.wy, 'leaf', '#68b85c', 10);
    }
    this.world.markNodeModified(node);

    for (let i = 0; i < spec.loot.length; i++) {
      const entry = spec.loot[i];
      const chanceRoll = hashFloat(this.world.seed, Math.round(node.wx * 10), Math.round(node.wy * 10), i + 700);
      if (chanceRoll > entry.chance) continue;

      const countRoll = hashFloat(this.world.seed, Math.round(node.wx * 10), Math.round(node.wy * 10), i + 800);
      const count = entry.min + Math.floor(countRoll * (entry.max - entry.min + 1));
      if (count > 0) {
        if (count <= 4) {
          for (let k = 0; k < count; k++) {
            this.spawnDrop(entry.itemId, 1, node.wx, node.wy, i * 10 + k);
          }
        } else {
          this.spawnDrop(entry.itemId, count, node.wx, node.wy, i);
        }
      }
    }

    this.events.emit('resource:destroyed', {
      kind: node.kind,
      wx: node.wx,
      wy: node.wy,
    });
  }

  spawnDrop(
    itemId: ItemId,
    count: number,
    wx: number,
    wy: number,
    salt = 0,
    meta?: { durability?: number; charges?: number; tintHex?: string }
  ): DroppedItem {
    const drop = this.dropPool.acquireOverwrite();
    const angle = hashFloat(this.world.seed, Math.round(wx * 100), Math.round(wy * 100), salt + 950) * Math.PI * 2;
    const speed = 1.45 + (salt % 4) * 0.38;
    drop.uid = `drop_${Date.now()}_${salt}`;
    drop.itemId = itemId;
    drop.count = count;
    drop.wx = wx;
    drop.wy = wy;
    drop.wz = 0.25;
    drop.vx = Math.cos(angle) * speed;
    drop.vy = Math.sin(angle) * speed;
    drop.vz = 3.1;
    drop.age = 0;
    drop.magnetized = false;
    drop.blockedPickupTimer = 0;
    drop.durability = meta?.durability;
    drop.charges = meta?.charges;
    drop.tintHex = meta?.tintHex;
    return drop;
  }

  updateDropsAndParticles(player: PlayerState, dt: number, pickupBonus = 0): void {
    if (this.backpackFullWarnTimer > 0) {
      this.backpackFullWarnTimer = Math.max(0, this.backpackFullWarnTimer - dt);
    }
    const pickupRadius = BASE_PICKUP_RANGE + pickupBonus;

    for (const drop of this.dropPool.items) {
      if (!drop.active) continue;
      drop.age += dt;
      if (drop.blockedPickupTimer > 0) {
        drop.blockedPickupTimer = Math.max(0, drop.blockedPickupTimer - dt);
      }

      if (drop.wz > 0 || drop.vz !== 0) {
        drop.wx += drop.vx * dt;
        drop.wy += drop.vy * dt;
        drop.wz += drop.vz * dt;
        drop.vz -= 12 * dt;
        if (drop.wz <= 0) {
          drop.wz = 0;
          if (Math.abs(drop.vz) > 1.2) {
            drop.vz = -drop.vz * 0.4;
            drop.vx *= 0.5;
            drop.vy *= 0.5;
          } else {
            drop.vz = 0;
            drop.vx = 0;
            drop.vy = 0;
          }
        }
      }

      if (drop.age < 0.25) continue;

      const d = dist2D(drop.wx, drop.wy, player.wx, player.wy);
      const canCarry = this.inventory.canAddItem(player.inventory, drop.itemId, drop.count);

      if (!canCarry) {
        drop.magnetized = false;
        if (d <= 0.75 && this.backpackFullWarnTimer <= 0 && drop.blockedPickupTimer <= 0) {
          drop.blockedPickupTimer = 5;
          this.backpackFullWarnTimer = 4;
          this.events.emit('ui:notify', {
            kind: 'warning',
            title: 'Backpack Full',
            subtitle: `${ITEM_DEFINITIONS[drop.itemId].name} left on the ground`,
          });
        }
        continue;
      }

      if (d <= pickupRadius * 1.45) {
        drop.magnetized = true;
      }

      if (drop.magnetized) {
        const dx = player.wx - drop.wx;
        const dy = player.wy - drop.wy;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        drop.wx += (dx / len) * 6.5 * dt;
        drop.wy += (dy / len) * 6.5 * dt;
      }

      if (d <= 0.55) {
        const added = this.inventory.addItem(player.inventory, drop.itemId, drop.count, {
          durability: drop.durability,
          charges: drop.charges,
          tintHex: drop.tintHex,
        });
        if (added > 0) {
          this.events.emit('item:picked', { itemId: drop.itemId, count: added });
          this.events.emit('audio:play', { sound: 'pickup' });
          this.events.emit('ui:notify', {
            kind: 'pickup',
            title: `+${added} ${ITEM_DEFINITIONS[drop.itemId].name}`,
          });
          drop.active = false;
        }
      }
    }

    for (const p of this.particlePool.items) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.wx += p.vx * dt;
      p.wy += p.vy * dt;
      p.wz = Math.max(0, p.wz + p.vz * dt);
      if (p.kind === 'chip' || p.kind === 'leaf' || p.kind === 'petal') {
        p.vz -= 9 * dt;
      }
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }
  }

  spawnParticles(
    wx: number,
    wy: number,
    kind: Particle['kind'],
    color: string,
    count: number,
    customWindX = 0,
    customWindY = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particlePool.acquireOverwrite();
      p.kind = kind;
      p.wx = wx + (Math.random() - 0.5) * 0.25;
      p.wy = wy + (Math.random() - 0.5) * 0.25;
      p.wz = kind === 'smoke' ? 0.55 : 0.35 + Math.random() * 0.4;
      p.vx = kind === 'smoke' ? customWindX * 0.9 + (Math.random() - 0.5) * 0.3 : (Math.random() - 0.5) * 2.2;
      p.vy = kind === 'smoke' ? customWindY * 0.4 + (Math.random() - 0.5) * 0.3 : (Math.random() - 0.5) * 2.2;
      p.vz = kind === 'smoke' ? 1.1 + Math.random() * 0.6 : 1.4 + Math.random() * 2.1;
      p.maxLife = kind === 'smoke' ? 1.1 + Math.random() * 0.5 : 0.45 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = kind === 'smoke' ? 4 + Math.random() * 3 : 3 + Math.random() * 2.5;
      p.color = color;
      p.alpha = kind === 'smoke' ? 0.55 : 1;
    }
  }

  private spawnHitParticles(node: ResourceNode): void {
    const spec = NODE_SPECS[node.kind];
    let color = '#78b85c';
    if (node.kind === 'boulder' || node.kind === 'frozen_boulder' || node.kind === 'iron_vein') color = '#a6b2bd';
    else if (node.kind === 'copper_vein') color = '#d6824b';
    else if (node.kind === 'gold_vein') color = '#f2c14e';
    else if (node.kind === 'clay_deposit') color = '#b87654';
    else if (node.kind === 'desert_rock') color = '#dea16b';
    else if (node.kind === 'ice_crystal') color = '#7be0f7';
    else if (node.kind === 'sakura_tree') color = '#f4a2be';
    else if (node.kind === 'autumn_maple') color = '#d96b30';
    else if (spec.isTree) color = '#7a5033';
    this.spawnParticles(node.wx, node.wy, 'chip', color, 6);
  }
}
