import { INVENTORY_CAPACITY, MAX_INVENTORY_CAPACITY } from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { EventBus } from '../core/EventBus';
import { EquipSlotKind, Inventory, InventorySlot, ItemId, PlayerState, ToolKind } from '../core/Types';
import { clamp } from '../utils/MathUtils';

export class InventorySystem {
  constructor(private readonly events: EventBus) {}

  getItemCount(inv: Inventory, itemId: ItemId): number {
    let total = 0;
    for (const slot of inv.slots) {
      if (slot.itemId === itemId) {
        total += slot.count;
      }
    }
    return total;
  }

  getUsedSlotCount(inv: Inventory, startIdx = 0): number {
    let used = 0;
    for (let i = startIdx; i < inv.slots.length; i++) {
      if (inv.slots[i].itemId !== null) used++;
    }
    return used;
  }

  canAddItem(inv: Inventory, itemId: ItemId, count: number): boolean {
    if (count <= 0) return false;
    const def = ITEM_DEFINITIONS[itemId];
    let remaining = count;

    if (def.maxStack > 1) {
      for (const slot of inv.slots) {
        if (slot.itemId === itemId && slot.count < def.maxStack) {
          remaining -= def.maxStack - slot.count;
          if (remaining <= 0) return true;
        }
      }
    }

    for (const slot of inv.slots) {
      if (slot.itemId === null) {
        remaining -= def.maxStack;
        if (remaining <= 0) return true;
      }
    }

    return false;
  }

  addItem(
    inv: Inventory,
    itemId: ItemId,
    count: number,
    meta?: { durability?: number; charges?: number; tintHex?: string }
  ): number {
    if (count <= 0 || !Number.isFinite(count)) return 0;
    const def = ITEM_DEFINITIONS[itemId];
    let remaining = Math.floor(count);
    let added = 0;

    if (def.maxStack > 1) {
      for (const slot of inv.slots) {
        if (slot.itemId === itemId && slot.count < def.maxStack) {
          const space = def.maxStack - slot.count;
          const add = Math.min(space, remaining);
          slot.count += add;
          remaining -= add;
          added += add;
          if (remaining <= 0) break;
        }
      }
    }

    for (const slot of inv.slots) {
      if (remaining <= 0) break;
      if (slot.itemId === null) {
        const add = Math.min(def.maxStack, remaining);
        slot.itemId = itemId;
        slot.count = add;
        slot.tintHex = meta?.tintHex;
        if (def.maxDurability) {
          slot.maxDurability = def.maxDurability;
          slot.durability = meta?.durability ?? def.maxDurability;
        } else {
          slot.maxDurability = undefined;
          slot.durability = undefined;
        }
        if (itemId === 'water_container') {
          slot.charges = meta?.charges ?? 3;
        } else {
          slot.charges = undefined;
        }
        remaining -= add;
        added += add;
      }
    }

    if (added > 0) {
      this.events.emit('inventory:changed', undefined);
    }
    return added;
  }

  hasItems(inv: Inventory, itemId: ItemId, count: number): boolean {
    if (count <= 0) return true;
    return this.getItemCount(inv, itemId) >= count;
  }

  consumeItem(inv: Inventory, itemId: ItemId, count: number): boolean {
    if (count <= 0 || !Number.isFinite(count)) return false;
    const needed = Math.floor(count);
    if (!this.hasItems(inv, itemId, needed)) return false;

    let remaining = needed;
    for (let i = inv.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = inv.slots[i];
      if (slot.itemId === itemId) {
        const take = Math.min(slot.count, remaining);
        slot.count -= take;
        remaining -= take;
        if (slot.count <= 0) {
          this.clearSlot(slot);
        }
      }
    }

    this.events.emit('inventory:changed', undefined);
    return true;
  }

  consumeFromSlot(inv: Inventory, slotIndex: number, count = 1): boolean {
    const slot = inv.slots[slotIndex];
    if (!slot || !slot.itemId || slot.count < count || count <= 0) return false;
    slot.count -= count;
    if (slot.count <= 0) {
      this.clearSlot(slot);
    }
    this.events.emit('inventory:changed', undefined);
    return true;
  }

  selectHotbar(player: PlayerState, index: number): void {
    const idx = clamp(Math.floor(index), 0, player.inventory.hotbarSize - 1);
    player.inventory.selectedHotbarIndex = idx;
    this.syncEquippedTool(player);
    this.events.emit('inventory:changed', undefined);
  }

  syncEquippedTool(player: PlayerState): void {
    const slot = player.inventory.slots[player.inventory.selectedHotbarIndex];
    if (!slot || !slot.itemId) {
      player.equippedTool = 'none';
      return;
    }
    const def = ITEM_DEFINITIONS[slot.itemId];
    player.equippedTool = def.toolKind ?? 'none';
  }

  syncBackpackCapacity(player: PlayerState): void {
    const backSlot = player.equipment?.back;
    const bonus = backSlot?.itemId ? ITEM_DEFINITIONS[backSlot.itemId]?.backpackBonusSlots ?? 0 : 0;
    const targetCap = clamp(INVENTORY_CAPACITY + bonus, INVENTORY_CAPACITY, MAX_INVENTORY_CAPACITY);

    if (player.inventory.slots.length < targetCap) {
      while (player.inventory.slots.length < targetCap) {
        player.inventory.slots.push({ itemId: null, count: 0 });
      }
    } else if (player.inventory.slots.length > targetCap) {
      // Only shrink empty trailing slots cleanly so items aren't lost
      while (
        player.inventory.slots.length > targetCap &&
        player.inventory.slots[player.inventory.slots.length - 1].itemId === null
      ) {
        player.inventory.slots.pop();
      }
    }
    player.inventory.capacity = player.inventory.slots.length;
  }

  equipItemFromSlot(player: PlayerState, slotIndex: number): { ok: boolean; message?: string } {
    const slot = player.inventory.slots[slotIndex];
    if (!slot || !slot.itemId) return { ok: false };
    const def = ITEM_DEFINITIONS[slot.itemId];
    if (!def.equipSlot) return { ok: false, message: 'Not wearable equipment' };

    const eqSlot: EquipSlotKind = def.equipSlot;
    const prevEquipped = player.equipment[eqSlot];
    player.equipment[eqSlot] = { ...slot };

    if (prevEquipped && prevEquipped.itemId) {
      player.inventory.slots[slotIndex] = { ...prevEquipped };
    } else {
      this.clearSlot(player.inventory.slots[slotIndex]);
    }

    this.syncBackpackCapacity(player);
    this.syncEquippedTool(player);
    this.events.emit('audio:play', { sound: 'sew' });
    this.events.emit('inventory:changed', undefined);
    return { ok: true, message: `Equipped ${def.name}` };
  }

  unequipSlot(player: PlayerState, eqSlot: EquipSlotKind): { ok: boolean; message?: string } {
    const equipped = player.equipment[eqSlot];
    if (!equipped || !equipped.itemId) return { ok: false };

    const emptyIdx = player.inventory.slots.findIndex((s) => s.itemId === null);
    if (emptyIdx < 0) {
      return { ok: false, message: 'Backpack is full' };
    }

    const name = ITEM_DEFINITIONS[equipped.itemId].name;
    player.inventory.slots[emptyIdx] = { ...equipped };
    player.equipment[eqSlot] = null;
    this.syncBackpackCapacity(player);
    this.events.emit('audio:play', { sound: 'ui' });
    this.events.emit('inventory:changed', undefined);
    return { ok: true, message: `Unequipped ${name}` };
  }

  applyDyeToEquipmentOrSlot(
    player: PlayerState,
    dyeSlotIndex: number,
    targetEquip: EquipSlotKind
  ): boolean {
    const dyeSlot = player.inventory.slots[dyeSlotIndex];
    if (!dyeSlot?.itemId) return false;
    const dyeDef = ITEM_DEFINITIONS[dyeSlot.itemId];
    if (!dyeDef.dyeColorHex) return false;

    const eq = player.equipment[targetEquip];
    if (!eq || !eq.itemId) return false;

    eq.tintHex = dyeDef.dyeColorHex;
    this.consumeFromSlot(player.inventory, dyeSlotIndex, 1);
    this.events.emit('audio:play', { sound: 'sew' });
    this.events.emit('ui:notify', {
      kind: 'info',
      title: `Dyed ${ITEM_DEFINITIONS[eq.itemId].name}`,
      subtitle: dyeDef.name,
    });
    return true;
  }

  toggleSlotLock(inv: Inventory, slotIndex: number): boolean {
    const slot = inv.slots[slotIndex];
    if (!slot) return false;
    slot.locked = !slot.locked;
    this.events.emit('inventory:changed', undefined);
    return true;
  }

  findToolSlotInHotbar(inv: Inventory, requiredTool: ToolKind): number {
    for (let i = 0; i < inv.hotbarSize && i < inv.slots.length; i++) {
      const itemId = inv.slots[i]?.itemId;
      if (itemId && ITEM_DEFINITIONS[itemId].toolKind === requiredTool) {
        return i;
      }
    }
    return -1;
  }

  findToolSlotInBackpack(inv: Inventory, requiredTool: ToolKind): number {
    for (let i = inv.hotbarSize; i < inv.slots.length; i++) {
      const itemId = inv.slots[i]?.itemId;
      if (itemId && ITEM_DEFINITIONS[itemId].toolKind === requiredTool) {
        return i;
      }
    }
    return -1;
  }

  damageSelectedTool(player: PlayerState, amount = 1): boolean {
    const slot = player.inventory.slots[player.inventory.selectedHotbarIndex];
    if (!slot || !slot.itemId || slot.durability === undefined) return false;
    slot.durability = Math.max(0, slot.durability - amount);
    if (slot.durability <= 0) {
      const brokenName = ITEM_DEFINITIONS[slot.itemId].name;
      this.clearSlot(slot);
      this.syncEquippedTool(player);
      this.events.emit('ui:notify', {
        kind: 'warning',
        title: `${brokenName} broke`,
        subtitle: 'Craft a replacement tool',
      });
    }
    this.events.emit('inventory:changed', undefined);
    return true;
  }

  useSlotItem(player: PlayerState, slotIndex: number): { used: boolean; message?: string } {
    const slot = player.inventory.slots[slotIndex];
    if (!slot || !slot.itemId) return { used: false };

    const def = ITEM_DEFINITIONS[slot.itemId];
    const itemId = slot.itemId;

    if (def.equipSlot) {
      const res = this.equipItemFromSlot(player, slotIndex);
      return { used: res.ok, message: res.message };
    }

    if (itemId === 'water_container') {
      const charges = slot.charges ?? 0;
      if (charges <= 0) {
        return { used: false, message: 'Waterskin empty — refill at water' };
      }
      if (player.stats.thirst >= player.stats.maxThirst - 1) {
        return { used: false, message: 'Already hydrated' };
      }
      slot.charges = charges - 1;
      player.stats.thirst = clamp(
        player.stats.thirst + (def.thirstRestore ?? 38),
        0,
        player.stats.maxThirst
      );
      this.events.emit('item:used', { itemId });
      this.events.emit('audio:play', { sound: 'water' });
      this.events.emit('inventory:changed', undefined);
      return { used: true, message: 'Drank fresh water' };
    }

    if (itemId === 'water_bottle') {
      if (player.stats.thirst >= player.stats.maxThirst - 1) {
        return { used: false, message: 'Already hydrated' };
      }
      player.stats.thirst = clamp(
        player.stats.thirst + (def.thirstRestore ?? 45),
        0,
        player.stats.maxThirst
      );
      this.consumeFromSlot(player.inventory, slotIndex, 1);
      this.addItem(player.inventory, 'empty_bottle', 1);
      this.events.emit('item:used', { itemId });
      this.events.emit('audio:play', { sound: 'water' });
      return { used: true, message: 'Drank Water Bottle' };
    }

    if (itemId === 'milk_bottle') {
      player.stats.thirst = clamp(player.stats.thirst + (def.thirstRestore ?? 35), 0, player.stats.maxThirst);
      player.stats.hunger = clamp(player.stats.hunger + (def.hungerRestore ?? 15), 0, player.stats.maxHunger);
      player.stats.health = clamp(player.stats.health + (def.healthRestore ?? 6), 0, player.stats.maxHealth);
      this.consumeFromSlot(player.inventory, slotIndex, 1);
      this.addItem(player.inventory, 'empty_bottle', 1);
      this.events.emit('item:used', { itemId });
      this.events.emit('audio:play', { sound: 'water' });
      return { used: true, message: 'Drank Milk Bottle' };
    }

    if (
      def.hungerRestore ||
      def.thirstRestore ||
      def.healthRestore ||
      def.warmthRestore ||
      def.sleepRestore ||
      def.staminaRestore ||
      def.buff
    ) {
      if (def.hungerRestore) {
        player.stats.hunger = clamp(player.stats.hunger + def.hungerRestore, 0, player.stats.maxHunger);
      }
      if (def.thirstRestore) {
        player.stats.thirst = clamp(player.stats.thirst + def.thirstRestore, 0, player.stats.maxThirst);
      }
      if (def.healthRestore) {
        player.stats.health = clamp(player.stats.health + def.healthRestore, 0, player.stats.maxHealth);
      }
      if (def.warmthRestore) {
        player.stats.warmth = clamp(player.stats.warmth + def.warmthRestore, 0, player.stats.maxWarmth);
      }
      if (def.sleepRestore) {
        player.stats.sleep = clamp(player.stats.sleep + def.sleepRestore, 0, player.stats.maxSleep);
      }
      if (def.staminaRestore) {
        player.stats.stamina = clamp(player.stats.stamina + def.staminaRestore, 0, player.stats.maxStamina);
      }
      if (def.buff) {
        if (!player.buffs) player.buffs = [];
        const existing = player.buffs.find((b) => b.id === def.id);
        if (existing) {
          existing.remainingSeconds = def.buff.durationSeconds;
        } else {
          player.buffs.push({
            id: def.id,
            label: def.buff.label,
            kind: def.buff.kind,
            multiplier: def.buff.multiplier,
            remainingSeconds: def.buff.durationSeconds,
          });
        }
      }
      player.animState = 'eat';
      this.consumeFromSlot(player.inventory, slotIndex, 1);
      this.events.emit('item:used', { itemId });
      this.events.emit('audio:play', { sound: 'eat' });
      return { used: true, message: def.buff ? `${def.name} (${def.buff.label})` : `Ate ${def.name}` };
    }

    return { used: false };
  }

  refillWaterContainers(inv: Inventory): boolean {
    let refilled = false;
    for (const slot of inv.slots) {
      if (slot.itemId === 'water_container' && (slot.charges ?? 0) < 3) {
        slot.charges = 3;
        refilled = true;
      }
    }
    if (refilled) {
      this.events.emit('inventory:changed', undefined);
    }
    return refilled;
  }

  fillEmptyBottles(inv: Inventory, maxCount = 64): number {
    let filled = 0;
    for (let i = 0; i < inv.slots.length && filled < maxCount; i++) {
      const slot = inv.slots[i];
      if (slot.itemId === 'empty_bottle' && slot.count > 0) {
        let take = Math.min(slot.count, maxCount - filled);
        if (take === slot.count && slot.count <= ITEM_DEFINITIONS.water_bottle.maxStack) {
          slot.itemId = 'water_bottle';
          filled += take;
        } else {
          while (take > 0 && this.canAddItem(inv, 'water_bottle', 1)) {
            this.consumeFromSlot(inv, i, 1);
            this.addItem(inv, 'water_bottle', 1);
            filled += 1;
            take -= 1;
          }
        }
      }
    }
    if (filled > 0) {
      this.events.emit('inventory:changed', undefined);
    }
    return filled;
  }

  swapSlots(inv: Inventory, indexA: number, indexB: number): void {
    if (
      indexA < 0 || indexA >= inv.slots.length ||
      indexB < 0 || indexB >= inv.slots.length ||
      indexA === indexB
    ) {
      return;
    }
    const src = inv.slots[indexA];
    const dst = inv.slots[indexB];
    if (src.itemId && dst.itemId === src.itemId) {
      const def = ITEM_DEFINITIONS[src.itemId];
      if (def.maxStack > 1 && dst.count < def.maxStack) {
        const move = Math.min(def.maxStack - dst.count, src.count);
        dst.count += move;
        src.count -= move;
        if (src.count <= 0) this.clearSlot(src);
        this.events.emit('inventory:changed', undefined);
        return;
      }
    }
    const tmp = { ...src };
    inv.slots[indexA] = { ...dst };
    inv.slots[indexB] = tmp;
    this.events.emit('inventory:changed', undefined);
  }

  splitStack(inv: Inventory, slotIndex: number): boolean {
    const src = inv.slots[slotIndex];
    if (!src || !src.itemId || src.count < 2) return false;
    const emptyIdx = inv.slots.findIndex((s) => s.itemId === null);
    if (emptyIdx < 0) return false;
    const half = Math.floor(src.count / 2);
    src.count -= half;
    inv.slots[emptyIdx] = {
      itemId: src.itemId,
      count: half,
    };
    this.events.emit('inventory:changed', undefined);
    return true;
  }

  sortBackpack(inv: Inventory): void {
    const start = inv.hotbarSize;
    const items: InventorySlot[] = [];
    const preserved = new Map<number, InventorySlot>();

    for (let i = start; i < inv.slots.length; i++) {
      const s = inv.slots[i];
      if (s.locked) {
        preserved.set(i, { ...s });
        continue;
      }
      if (s.itemId && s.count > 0) {
        const def = ITEM_DEFINITIONS[s.itemId];
        if (def.maxStack > 1) {
          let rem = s.count;
          for (const ex of items) {
            if (ex.itemId === s.itemId && ex.count < def.maxStack) {
              const mv = Math.min(def.maxStack - ex.count, rem);
              ex.count += mv;
              rem -= mv;
            }
          }
          if (rem > 0) items.push({ itemId: s.itemId, count: rem });
        } else {
          items.push({ ...s });
        }
      }
    }
    const catRank: Record<string, number> = {
      tool: 0,
      clothing: 1,
      utility: 2,
      food: 3,
      structure: 4,
      material: 5,
      resource: 6,
    };
    items.sort((a, b) => {
      const da = ITEM_DEFINITIONS[a.itemId!];
      const db = ITEM_DEFINITIONS[b.itemId!];
      const cr = (catRank[da.category] ?? 9) - (catRank[db.category] ?? 9);
      if (cr !== 0) return cr;
      return da.name.localeCompare(db.name);
    });
    let cursor = 0;
    for (let i = start; i < inv.slots.length; i++) {
      if (preserved.has(i)) {
        inv.slots[i] = preserved.get(i)!;
      } else {
        inv.slots[i] = items[cursor] ? { ...items[cursor++] } : { itemId: null, count: 0 };
      }
    }
    this.events.emit('inventory:changed', undefined);
  }

  transferBetweenSlots(
    fromSlots: InventorySlot[],
    fromIdx: number,
    toSlots: InventorySlot[],
    toIdx: number
  ): void {
    const src = fromSlots[fromIdx];
    const dst = toSlots[toIdx];
    if (!src || !dst || !src.itemId) return;

    const def = ITEM_DEFINITIONS[src.itemId];
    if (dst.itemId === null) {
      toSlots[toIdx] = { ...src };
      this.clearSlot(src);
    } else if (dst.itemId === src.itemId && def.maxStack > 1) {
      const space = def.maxStack - dst.count;
      const move = Math.min(space, src.count);
      dst.count += move;
      src.count -= move;
      if (src.count <= 0) this.clearSlot(src);
    } else {
      const tmp = { ...dst };
      toSlots[toIdx] = { ...src };
      fromSlots[fromIdx] = tmp;
    }
    this.events.emit('inventory:changed', undefined);
  }

  depositMatchingToChest(playerInv: Inventory, chestSlots: InventorySlot[]): number {
    const chestItems = new Set<ItemId>();
    for (const s of chestSlots) {
      if (s.itemId) chestItems.add(s.itemId);
    }
    let moved = 0;
    for (let i = playerInv.hotbarSize; i < playerInv.slots.length; i++) {
      const s = playerInv.slots[i];
      if (!s.itemId || s.locked || !chestItems.has(s.itemId)) continue;
      const def = ITEM_DEFINITIONS[s.itemId];
      for (let c = 0; c < chestSlots.length && s.count > 0; c++) {
        const cs = chestSlots[c];
        if (cs.itemId === s.itemId && cs.count < def.maxStack) {
          const mv = Math.min(def.maxStack - cs.count, s.count);
          cs.count += mv;
          s.count -= mv;
          moved += mv;
        } else if (cs.itemId === null) {
          chestSlots[c] = { ...s };
          moved += s.count;
          this.clearSlot(s);
          break;
        }
      }
      if (s.count <= 0) this.clearSlot(s);
    }
    if (moved > 0) this.events.emit('inventory:changed', undefined);
    return moved;
  }

  lootAllFromChest(playerInv: Inventory, chestSlots: InventorySlot[]): number {
    let moved = 0;
    for (const cs of chestSlots) {
      if (!cs.itemId || cs.count <= 0) continue;
      const added = this.addItem(playerInv, cs.itemId, cs.count, {
        durability: cs.durability,
        charges: cs.charges,
        tintHex: cs.tintHex,
      });
      if (added > 0) {
        cs.count -= added;
        moved += added;
        if (cs.count <= 0) this.clearSlot(cs);
      }
    }
    if (moved > 0) this.events.emit('inventory:changed', undefined);
    return moved;
  }

  dropPercentRawMaterials(inv: Inventory, ratio: number): { itemId: ItemId; count: number }[] {
    const dropped: { itemId: ItemId; count: number }[] = [];
    for (const slot of inv.slots) {
      if (!slot.itemId || slot.count <= 0 || slot.locked) continue;
      const def = ITEM_DEFINITIONS[slot.itemId];
      if (!def.isRawMaterial) continue;
      const dropCount = Math.floor(slot.count * ratio);
      if (dropCount > 0) {
        slot.count -= dropCount;
        dropped.push({ itemId: slot.itemId, count: dropCount });
        if (slot.count <= 0) {
          this.clearSlot(slot);
        }
      }
    }
    if (dropped.length > 0) {
      this.events.emit('inventory:changed', undefined);
    }
    return dropped;
  }

  clearSlot(slot: InventorySlot): void {
    slot.itemId = null;
    slot.count = 0;
    slot.durability = undefined;
    slot.maxDurability = undefined;
    slot.charges = undefined;
    slot.tintHex = undefined;
    slot.locked = false;
  }
}
