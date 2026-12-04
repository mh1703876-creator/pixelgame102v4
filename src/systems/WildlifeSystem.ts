import { CHUNK_SIZE } from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { EventBus } from '../core/EventBus';
import { PlayerState, WildlifeEntity } from '../core/Types';
import { createWildlife, WILDLIFE_SPECS } from '../entities/Wildlife';
import { hashFloat } from '../utils/Hash';
import { angleToFacing, dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { WorldQueries } from '../world/WorldQueries';
import { GatheringSystem } from './GatheringSystem';
import { InventorySystem } from './InventorySystem';

export class WildlifeSystem {
  public entities: WildlifeEntity[] = [];
  private spawnedChunks = new Set<string>();

  constructor(
    private readonly world: WorldManager,
    private readonly queries: WorldQueries,
    private readonly inventory?: InventorySystem,
    private readonly gathering?: GatheringSystem,
    private readonly events?: EventBus
  ) {}

  reset(restored: WildlifeEntity[] = []): void {
    this.entities = restored.map((w) => ({ ...w }));
    this.spawnedChunks.clear();
  }

  update(player: PlayerState, dt: number, worldTime = 0.35): void {
    const isNight = worldTime >= 19 / 24 || worldTime < 5 / 24;

    // Spawn up to 34 biome/elevation/nocturnal/water-matched wildlife entities
    if (this.entities.length < 34) {
      for (const [key, chunk] of this.world.chunks.entries()) {
        if (this.spawnedChunks.has(key)) continue;
        this.spawnedChunks.add(key);

        const roll = hashFloat(this.world.seed, chunk.cx, chunk.cy, 610);
        if (roll > 0.78) continue;

        const lx = 3 + Math.floor(hashFloat(this.world.seed, chunk.cx, chunk.cy, 611) * (CHUNK_SIZE - 6));
        const ly = 3 + Math.floor(hashFloat(this.world.seed, chunk.cx, chunk.cy, 612) * (CHUNK_SIZE - 6));
        const wx = chunk.cx * CHUNK_SIZE + lx + 0.5;
        const wy = chunk.cy * CHUNK_SIZE + ly + 0.5;
        const tx = Math.floor(wx);
        const ty = Math.floor(wy);
        if (!this.queries.isTileWalkable(tx, ty)) continue;

        const isWater = this.queries.isWaterTile(tx, ty);
        const biome = this.queries.getBiomeAt(wx, wy);
        const nearWater = isWater || this.queries.findNearestWaterTile(wx, wy, 3.0) !== null;
        const elevation = this.queries.getHeightAt(wx, wy);

        const entity = createWildlife(
          `wl_${chunk.cx}_${chunk.cy}`,
          biome,
          wx,
          wy,
          roll,
          nearWater,
          isNight,
          elevation
        );
        // Ensure aquatic koi only spawns if actually on water (or fallback to frog/duck on shore)
        if (entity.kind === 'koi_fish' && !isWater) {
          entity.kind = 'turtle';
        }
        if (isWater && entity.kind !== 'koi_fish' && entity.kind !== 'duck' && entity.kind !== 'frog' && entity.kind !== 'turtle') {
          entity.kind = 'duck';
        }

        this.entities.push(entity);
        if (this.entities.length >= 34) break;
      }
    }

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const w = this.entities[i];
      const spec = WILDLIFE_SPECS[w.kind];
      const playerDist = dist2D(w.wx, w.wy, player.wx, player.wy);
      if (playerDist > 54 && !w.tamed) {
        this.entities.splice(i, 1);
        continue;
      }

      if (w.resourceCooldown > 0) {
        w.resourceCooldown = Math.max(0, w.resourceCooldown - dt);
      }
      if (w.breedCooldown && w.breedCooldown > 0) {
        w.breedCooldown = Math.max(0, w.breedCooldown - dt);
      }

      w.animTime += dt;
      w.stateTimer -= dt;

      // Babies mature gradually into adults
      if (w.isBaby && w.animTime > 120) {
        w.isBaby = false;
      }

      const fleeRadius = w.tamed
        ? 0
        : w.kind === 'deer' ||
            w.kind === 'rabbit' ||
            w.kind === 'fox' ||
            w.kind === 'arctic_fox' ||
            w.kind === 'wolf' ||
            w.kind === 'songbird' ||
            w.kind === 'parrot' ||
            w.kind === 'monkey'
          ? 3.1
          : w.kind === 'stone_golem'
            ? 0
            : 1.6;

      if (fleeRadius > 0 && playerDist < fleeRadius && player.isSprinting) {
        w.state = 'flee';
        w.stateTimer = 1.6;
        const dx = w.wx - player.wx;
        const dy = w.wy - player.wy;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        w.vx = (dx / len) * spec.fleeSpeed;
        w.vy = (dy / len) * spec.fleeSpeed;
      } else if (w.tamed && playerDist > 2.6 && playerDist < 18) {
        w.state = 'wander';
        w.stateTimer = 0.6;
        const dx = player.wx - w.wx;
        const dy = player.wy - w.wy;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        w.vx = (dx / len) * spec.wanderSpeed * 1.6;
        w.vy = (dy / len) * spec.wanderSpeed * 1.6;
      } else if (w.stateTimer <= 0) {
        const r = Math.random();
        if (w.state === 'idle' && r < 0.65) {
          w.state = 'wander';
          w.stateTimer = 1.4 + Math.random() * 1.8;
          const ang = Math.random() * Math.PI * 2;
          w.vx = Math.cos(ang) * spec.wanderSpeed;
          w.vy = Math.sin(ang) * spec.wanderSpeed;
        } else if (w.state === 'idle') {
          w.state = 'eat';
          w.stateTimer = 1.8 + Math.random() * 1.5;
          w.vx = 0;
          w.vy = 0;
        } else {
          w.state = 'idle';
          w.stateTimer = 2.0 + Math.random() * 2.5;
          w.vx = 0;
          w.vy = 0;
        }
      }

      if (w.state === 'wander' || w.state === 'flee') {
        const nx = w.wx + w.vx * dt;
        const ny = w.wy + w.vy * dt;
        const ntx = Math.floor(nx);
        const nty = Math.floor(ny);

        const isAquaticOnly = w.kind === 'koi_fish';
        const allowWater =
          isAquaticOnly || w.kind === 'duck' || w.kind === 'frog' || w.kind === 'turtle' || w.kind === 'crab' || w.kind === 'butterfly' || w.kind === 'firefly' || w.kind === 'honeybee' || w.kind === 'parrot' || w.kind === 'owl';
        const canCrossOneStep =
          w.kind === 'mountain_goat' ||
          w.kind === 'stone_golem' ||
          w.kind === 'arctic_fox' ||
          w.kind === 'wolf' ||
          w.kind === 'deer' ||
          w.kind === 'butterfly' ||
          w.kind === 'songbird' ||
          w.kind === 'owl' ||
          w.kind === 'firefly' ||
          w.kind === 'parrot' ||
          w.kind === 'honeybee';

        const waterOk = isAquaticOnly ? this.queries.isWaterTile(ntx, nty) : allowWater || !this.queries.isWaterTile(ntx, nty);
        const stepOk = this.queries.canStepBetween(w.wx, w.wy, nx, ny, canCrossOneStep).allowed;

        if (this.queries.isTileWalkable(ntx, nty) && waterOk && stepOk) {
          w.wx = nx;
          w.wy = ny;
          w.facing = angleToFacing(w.vx, w.vy);
        } else {
          w.vx = -w.vx;
          w.vy = -w.vy;
        }
      }
    }
  }

  interactWithAnimal(player: PlayerState, animalUid: string): boolean {
    const animal = this.entities.find((a) => a.uid === animalUid);
    if (!animal) return false;
    const spec = WILDLIFE_SPECS[animal.kind];

    this.events?.emit('audio:play', { sound: spec.soundKey });

    // Taming or Breeding with Berry, Wheat, or Carrot in selected hand slot
    const selected = player.inventory.slots[player.inventory.selectedHotbarIndex];
    const isTreat =
      selected?.itemId === 'berry' ||
      selected?.itemId === 'wheat' ||
      selected?.itemId === 'carrot' ||
      selected?.itemId === 'banana';

    if (!animal.tamed && isTreat && this.inventory) {
      if (this.inventory.consumeFromSlot(player.inventory, player.inventory.selectedHotbarIndex, 1)) {
        animal.tamed = true;
        this.gathering?.spawnParticles(animal.wx, animal.wy, 'heal', '#f78fb3', 8);
        this.events?.emit('animal:tamed', { kind: animal.kind });
        this.events?.emit('ui:notify', {
          kind: 'discovery',
          title: `Befriended ${spec.name}!`,
          subtitle: 'Now a loyal companion with faster, double harvests',
        });
        return true;
      }
    }

    // Breed two nearby tamed adults of the same species!
    if (
      animal.tamed &&
      !animal.isBaby &&
      (animal.breedCooldown ?? 0) <= 0 &&
      isTreat &&
      this.inventory &&
      this.entities.length < 44
    ) {
      const mate = this.entities.find(
        (other) =>
          other.uid !== animal.uid &&
          other.kind === animal.kind &&
          other.tamed &&
          !other.isBaby &&
          (other.breedCooldown ?? 0) <= 0 &&
          dist2D(other.wx, other.wy, animal.wx, animal.wy) <= 6.5
      );
      if (mate && this.inventory.consumeFromSlot(player.inventory, player.inventory.selectedHotbarIndex, 1)) {
        animal.breedCooldown = 140;
        mate.breedCooldown = 140;
        const baby: WildlifeEntity = {
          uid: `wl_baby_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          kind: animal.kind,
          wx: (animal.wx + mate.wx) * 0.5,
          wy: (animal.wy + mate.wy) * 0.5,
          vx: 0,
          vy: 0,
          facing: 'SE',
          state: 'idle',
          stateTimer: 1.5,
          animTime: 0,
          homeWx: animal.wx,
          homeWy: animal.wy,
          resourceCooldown: 30,
          hp: 3,
          tamed: true,
          isBaby: true,
          breedCooldown: 140,
          variant: animal.variant ?? 0,
        };
        this.entities.push(baby);
        this.gathering?.spawnParticles(baby.wx, baby.wy, 'heal', '#ff9ec7', 10);
        this.events?.emit('ui:notify', {
          kind: 'discovery',
          title: `Baby ${spec.name} Born!`,
          subtitle: 'Your tamed companions raised a friendly offspring',
        });
        return true;
      }
    }

    if (animal.resourceCooldown > 0) {
      this.events?.emit('ui:notify', {
        kind: 'info',
        title: `${spec.name} is resting`,
        subtitle: `Ready again in ${Math.ceil(animal.resourceCooldown)}s`,
      });
      return true;
    }

    if (spec.requiresEmptyBottle) {
      if (!this.inventory || !this.inventory.consumeItem(player.inventory, 'empty_bottle', 1)) {
        this.events?.emit('ui:notify', {
          kind: 'warning',
          title: 'Need Empty Bottle',
          subtitle: `Keep an Empty Bottle in inventory to milk ${spec.name}`,
        });
        return false;
      }
    }

    animal.resourceCooldown = animal.tamed ? spec.harvestCooldownSeconds * 0.65 : spec.harvestCooldownSeconds;

    if (spec.harvestItem && this.gathering) {
      const yieldCount = animal.tamed ? 2 : 1;
      this.gathering.spawnDrop(spec.harvestItem, yieldCount, animal.wx, animal.wy, 12);
      if (spec.bonusItem) {
        this.gathering.spawnDrop(spec.bonusItem, 1, animal.wx, animal.wy, 13);
      }
      this.events?.emit('ui:notify', {
        kind: 'pickup',
        title: `${spec.name}: +${yieldCount} ${ITEM_DEFINITIONS[spec.harvestItem].name}`,
      });
    } else {
      this.events?.emit('ui:notify', {
        kind: 'info',
        title: `${spec.name} purrs happily`,
      });
    }

    return true;
  }
}
