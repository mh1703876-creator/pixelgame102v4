import { ITEM_DEFINITIONS } from '../config/items';
import { STRUCTURE_DEFINITIONS } from '../config/structures';
import { EventBus } from '../core/EventBus';
import { FacingDirection, ItemId, PlayerState, TileId } from '../core/Types';
import { isNodeBlocking } from '../entities/ResourceNode';
import { createStructure } from '../entities/Structure';
import { dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { GatheringSystem } from './GatheringSystem';
import { InventorySystem } from './InventorySystem';

export interface PlacementPreview {
  active: boolean;
  itemId: ItemId | null;
  tx: number;
  ty: number;
  rotation: number;
  valid: boolean;
  reason: string;
}

const FACING_OFFSETS: Record<FacingDirection, [number, number]> = {
  N: [-1, -1],
  NE: [0, -1],
  E: [1, -1],
  SE: [1, 0],
  S: [1, 1],
  SW: [0, 1],
  W: [-1, 1],
  NW: [-1, 0],
};

export class BuildingSystem {
  public preview: PlacementPreview = {
    active: false,
    itemId: null,
    tx: 0,
    ty: 0,
    rotation: 0,
    valid: false,
    reason: '',
  };

  private customTarget: { tx: number; ty: number } | null = null;

  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly gathering: GatheringSystem,
    private readonly events: EventBus
  ) {}

  isBuildableItem(itemId: ItemId | null): boolean {
    if (!itemId) return false;
    const def = ITEM_DEFINITIONS[itemId];
    return Boolean(def.placesStructure || def.placesBridge || def.placesDock);
  }

  enterBuildMode(player: PlayerState, itemId?: ItemId): boolean {
    const candidate =
      itemId ??
      player.inventory.slots[player.inventory.selectedHotbarIndex]?.itemId ??
      this.findFirstBuildableItem(player);

    if (!candidate || !this.isBuildableItem(candidate)) {
      this.events.emit('ui:notify', {
        kind: 'info',
        title: 'No Structure Kit Selected',
        subtitle: 'Craft a Campfire, Tent, Cottage, Bridge, Dock, or Workbench first',
      });
      return false;
    }

    if (!this.inventory.hasItems(player.inventory, candidate, 1)) {
      return false;
    }

    this.preview.active = true;
    this.preview.itemId = candidate;
    this.preview.rotation = 0;
    this.customTarget = null;
    this.updatePreview(player);
    return true;
  }

  exitBuildMode(): void {
    this.preview.active = false;
    this.preview.itemId = null;
    this.preview.rotation = 0;
    this.customTarget = null;
  }

  toggleBuildMode(player: PlayerState): void {
    if (this.preview.active) {
      this.exitBuildMode();
    } else {
      this.enterBuildMode(player);
    }
  }

  rotatePreview(): void {
    if (!this.preview.active) return;
    this.preview.rotation = (this.preview.rotation + 1) % 4;
    this.events.emit('audio:play', { sound: 'ui' });
  }

  setPointerTarget(player: PlayerState, wx: number, wy: number): void {
    if (!this.preview.active) return;
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    if (dist2D(tx + 0.5, ty + 0.5, player.wx, player.wy) <= 3.1) {
      this.customTarget = { tx, ty };
      this.updatePreview(player);
    }
  }

  updatePreview(player: PlayerState): void {
    if (!this.preview.active || !this.preview.itemId) return;

    if (!this.inventory.hasItems(player.inventory, this.preview.itemId, 1)) {
      this.exitBuildMode();
      return;
    }

    if (this.customTarget) {
      this.preview.tx = this.customTarget.tx;
      this.preview.ty = this.customTarget.ty;
    } else {
      const [ox, oy] = FACING_OFFSETS[player.facing];
      this.preview.tx = Math.floor(player.wx + ox * 1.15);
      this.preview.ty = Math.floor(player.wy + oy * 1.15);
    }

    const check = this.validateTile(player, this.preview.itemId, this.preview.tx, this.preview.ty);
    this.preview.valid = check.valid;
    this.preview.reason = check.reason;
  }

  validateTile(
    player: PlayerState,
    itemId: ItemId,
    tx: number,
    ty: number
  ): { valid: boolean; reason: string } {
    const def = ITEM_DEFINITIONS[itemId];
    const cx = tx + 0.5;
    const cy = ty + 0.5;

    if (dist2D(cx, cy, player.wx, player.wy) > 3.2) {
      return { valid: false, reason: 'Too far away' };
    }

    const tile = this.world.getTileAt(tx, ty);

    if (tile === TileId.LAVA_CRUST) {
      return { valid: false, reason: 'Cannot build on molten lava' };
    }

    if (def.placesBridge) {
      if (tile !== TileId.SHALLOW_WATER && tile !== TileId.DEEP_WATER) {
        return { valid: false, reason: 'Bridges must be placed on water' };
      }
      return { valid: true, reason: 'Place Bridge' };
    }

    if (def.placesDock) {
      if (tile !== TileId.SHALLOW_WATER && tile !== TileId.DEEP_WATER) {
        return { valid: false, reason: 'Docks must extend over water' };
      }
      return { valid: true, reason: 'Place Wooden Dock' };
    }

    const structKind = def.placesStructure;
    if (!structKind) {
      return { valid: false, reason: 'Not buildable' };
    }

    const structDef = STRUCTURE_DEFINITIONS[structKind];
    const isWater = tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER;
    if (structDef.placeOnWater) {
      if (!isWater) {
        return { valid: false, reason: `${structDef.name} must span water` };
      }
    } else if (isWater) {
      return { valid: false, reason: 'Cannot build on water' };
    }

    if (structDef.blocksMovement && dist2D(cx, cy, player.wx, player.wy) < 0.65) {
      return { valid: false, reason: 'Step back to place' };
    }

    const nodes = this.world.queryNodes(cx, cy, 0.7);
    for (const n of nodes) {
      if (isNodeBlocking(n)) {
        return { valid: false, reason: 'Clear obstacle first' };
      }
    }

    const existingStructs = this.world.queryStructures(cx, cy, 0.65);
    if (existingStructs.length > 0) {
      return { valid: false, reason: 'Tile occupied' };
    }

    return { valid: true, reason: `Place ${structDef.name}` };
  }

  confirmPlacement(player: PlayerState): boolean {
    if (!this.preview.active || !this.preview.itemId) return false;
    this.updatePreview(player);
    if (!this.preview.valid) {
      this.events.emit('ui:notify', {
        kind: 'warning',
        title: 'Cannot Build Here',
        subtitle: this.preview.reason,
      });
      return false;
    }

    const itemId = this.preview.itemId;
    const def = ITEM_DEFINITIONS[itemId];
    const tx = this.preview.tx;
    const ty = this.preview.ty;
    const rotation = this.preview.rotation;

    if (!this.inventory.consumeItem(player.inventory, itemId, 1)) {
      this.exitBuildMode();
      return false;
    }

    if (def.placesBridge) {
      this.world.setTileAt(tx, ty, TileId.WOOD_BRIDGE);
      this.gathering.spawnParticles(tx + 0.5, ty + 0.5, 'chip', '#ab7648', 8);
      this.events.emit('structure:placed', { kind: 'floor', wx: tx + 0.5, wy: ty + 0.5 });
      this.events.emit('audio:play', { sound: 'craft' });
      this.events.emit('ui:notify', { kind: 'info', title: 'Built Wooden Bridge' });
    } else if (def.placesDock) {
      this.world.setTileAt(tx, ty, TileId.DOCK_PLANK);
      this.gathering.spawnParticles(tx + 0.5, ty + 0.5, 'chip', '#b98752', 8);
      this.events.emit('structure:placed', { kind: 'dock', wx: tx + 0.5, wy: ty + 0.5 });
      this.events.emit('audio:play', { sound: 'craft' });
      this.events.emit('ui:notify', { kind: 'info', title: 'Built Waterfront Dock' });
    } else if (def.placesStructure) {
      const uid = `struct_${tx}_${ty}_${Date.now()}`;
      const struct = createStructure(
        uid,
        def.placesStructure,
        tx + 0.5,
        ty + 0.5,
        rotation,
        undefined,
        def.plantsCrop ?? 'berry'
      );
      this.world.addStructure(struct);
      this.gathering.spawnParticles(tx + 0.5, ty + 0.5, 'chip', '#d9b17c', 8);
      this.events.emit('structure:placed', { kind: def.placesStructure, wx: tx + 0.5, wy: ty + 0.5 });
      this.events.emit('audio:play', { sound: 'craft' });
      this.events.emit('ui:notify', {
        kind: 'info',
        title: `Built ${STRUCTURE_DEFINITIONS[def.placesStructure].name}`,
      });
    }

    this.inventory.syncEquippedTool(player);
    if (!this.inventory.hasItems(player.inventory, itemId, 1)) {
      this.exitBuildMode();
    } else {
      this.customTarget = null;
      this.updatePreview(player);
    }

    return true;
  }

  private findFirstBuildableItem(player: PlayerState): ItemId | null {
    for (const slot of player.inventory.slots) {
      if (slot.itemId && this.isBuildableItem(slot.itemId)) {
        return slot.itemId;
      }
    }
    return null;
  }
}
