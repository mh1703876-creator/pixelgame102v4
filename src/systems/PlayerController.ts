import {
  COYOTE_TIME_SEC,
  JUMP_BUFFER_SEC,
  JUMP_COOLDOWN_SEC,
  JUMP_GRAVITY,
  JUMP_STAMINA_COST,
  JUMP_VELOCITY,
  PLAYER_ACCEL,
  PLAYER_BASE_SPEED,
  PLAYER_DECEL,
  PLAYER_SPRINT_MULT,
  PLAYER_SWIM_SPEED_MULT,
  PLAYER_WADE_SPEED_MULT,
  RAFT_WATER_SPEED_MULT,
  STAMINA_REGEN_RATE,
  STAMINA_SPRINT_DRAIN,
  STAMINA_SWIM_DRAIN,
  SWIM_DROWN_HP_DRAIN,
  WATER_RECESS_DEEP,
  WATER_RECESS_SHALLOW,
} from '../config/constants';
import { ITEM_DEFINITIONS } from '../config/items';
import { InputState, PlayerState, TileId } from '../core/Types';
import { angleToFacing, clamp, lerp } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { WorldQueries } from '../world/WorldQueries';
import { CollisionSystem } from './CollisionSystem';
import { FootprintSystem } from './FootprintSystem';
import { getStaminaRegenMultiplier, getSurvivalSpeedMultiplier } from './SurvivalSystem';

export class PlayerController {
  private footstepTimer = 0;
  private drownWarnTimer = 0;
  private cliffWarnTimer = 0;
  private swimSkillAccum = 0;

  constructor(
    private readonly collision: CollisionSystem,
    private readonly queries: WorldQueries,
    private readonly world: WorldManager,
    private readonly footprints: FootprintSystem,
    private readonly onFootstep: (soundKey: string) => void,
    private readonly onNotify?: (kind: 'info' | 'warning', title: string, subtitle?: string) => void,
    private readonly onLand?: (player: PlayerState, tile: TileId) => void
  ) {}

  private hasRaftAvailable(player: PlayerState): boolean {
    const selected = player.inventory.slots[player.inventory.selectedHotbarIndex];
    if (selected?.itemId === 'wooden_raft') return true;
    for (let i = 0; i < player.inventory.hotbarSize && i < player.inventory.slots.length; i++) {
      if (player.inventory.slots[i]?.itemId === 'wooden_raft') return true;
    }
    return false;
  }

  private getClothingAndBuffSpeedMult(player: PlayerState): { speedMult: number; swimMult: number } {
    let speedBonus = 0;
    let swimBonus = 0;
    const eq = player.equipment;
    for (const slot of [eq.head, eq.torso, eq.legs, eq.back, eq.accessory]) {
      if (!slot?.itemId) continue;
      const def = ITEM_DEFINITIONS[slot.itemId];
      if (def?.speedBonus) speedBonus += def.speedBonus;
      if (def?.swimBonus) swimBonus += def.swimBonus;
    }
    for (const buff of player.buffs) {
      if (buff.kind === 'speed') speedBonus += buff.multiplier - 1;
    }
    const swimLevel = player.skills?.swimming?.level ?? 1;
    swimBonus += Math.min(0.45, (swimLevel - 1) * 0.06);
    return {
      speedMult: 1 + speedBonus,
      swimMult: 1 + swimBonus,
    };
  }

  private getFacingStepVector(facing: PlayerState['facing']): { fx: number; fy: number } {
    switch (facing) {
      case 'E': return { fx: 0.707, fy: -0.707 };
      case 'NE': return { fx: 0, fy: -1 };
      case 'N': return { fx: -0.707, fy: -0.707 };
      case 'NW': return { fx: -1, fy: 0 };
      case 'W': return { fx: -0.707, fy: 0.707 };
      case 'SW': return { fx: 0, fy: 1 };
      case 'S': return { fx: 0.707, fy: 0.707 };
      case 'SE':
      default:
        return { fx: 1, fy: 0 };
    }
  }

  update(player: PlayerState, input: InputState, dt: number): void {
    if (player.deathTimer > 0) return;

    if (player.actionCooldown > 0) player.actionCooldown = Math.max(0, player.actionCooldown - dt);
    if (player.actionTimer > 0) player.actionTimer = Math.max(0, player.actionTimer - dt);
    if (player.hurtTimer > 0) player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    if (player.jumpCooldown > 0) player.jumpCooldown = Math.max(0, player.jumpCooldown - dt);
    if (player.landSquashTimer > 0) player.landSquashTimer = Math.max(0, player.landSquashTimer - dt);
    if (this.drownWarnTimer > 0) this.drownWarnTimer = Math.max(0, this.drownWarnTimer - dt);
    if (this.cliffWarnTimer > 0) this.cliffWarnTimer = Math.max(0, this.cliffWarnTimer - dt);

    const rawX = input.moveX + input.moveY;
    const rawY = input.moveY - input.moveX;
    const mag = Math.hypot(rawX, rawY);
    const hasInput = mag > 0.05;
    const dirX = hasInput ? rawX / mag : 0;
    const dirY = hasInput ? rawY / mag : 0;

    const tile = this.queries.getTileAt(player.wx, player.wy);
    const terrainHeight = this.queries.getEffectiveGroundHeight(player.wx, player.wy);
    const inShallow = tile === TileId.SHALLOW_WATER;
    const inDeep = tile === TileId.DEEP_WATER;
    const prevInWater = player.inWater;

    player.inWater = (inShallow || inDeep) && !player.isJumping;
    player.waterDepth = inDeep ? 'deep' : inShallow ? 'shallow' : 'none';
    const hasRaft = this.hasRaftAvailable(player);
    player.ridingRaft = (inShallow || inDeep) && hasRaft && !player.isJumping;
    player.isSwimming = (inShallow || inDeep) && !player.ridingRaft && inDeep && !player.isJumping;

    if (!prevInWater && player.inWater) {
      this.onFootstep('splash');
    }

    // Ground height target
    let targetGroundZ = terrainHeight;
    if (inShallow || inDeep) {
      if (hasRaft) {
        targetGroundZ = terrainHeight + (inDeep ? WATER_RECESS_DEEP : WATER_RECESS_SHALLOW) + 0.14;
      } else {
        targetGroundZ = terrainHeight + (inDeep ? WATER_RECESS_DEEP - 0.12 : WATER_RECESS_SHALLOW);
      }
    }
    player.groundZ = targetGroundZ;

    // Coyote time & jump buffer
    if (!player.isJumping && Math.abs(player.wz - targetGroundZ) < 0.08) {
      player.coyoteTimer = COYOTE_TIME_SEC;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      player.jumpBufferTimer = JUMP_BUFFER_SEC;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    // Trigger jump if grounded/coyote and not riding raft/swimming deep
    if (
      player.jumpBufferTimer > 0 &&
      player.jumpCooldown <= 0 &&
      (player.coyoteTimer > 0 || !player.isJumping) &&
      !player.isSwimming
    ) {
      const fVec = hasInput ? { fx: dirX, fy: dirY } : this.getFacingStepVector(player.facing);
      const probeStep = this.queries.canStepBetween(
        player.wx,
        player.wy,
        player.wx + fVec.fx * 0.85,
        player.wy + fVec.fy * 0.85,
        true
      );
      if (!probeStep.allowed && probeStep.blockedReason === 'too_steep' && !hasInput) {
        player.jumpBufferTimer = 0;
        this.onFootstep('jump_blocked');
        if (this.cliffWarnTimer <= 0) {
          this.cliffWarnTimer = 2.0;
          this.onNotify?.('warning', 'Too Steep to Jump', 'Jump only clears 1-level terrain gaps');
        }
      } else if (player.stats.stamina >= 2) {
        player.jumpBufferTimer = 0;
        player.coyoteTimer = 0;
        player.isJumping = true;
        player.vz = JUMP_VELOCITY;
        player.jumpCooldown = JUMP_COOLDOWN_SEC;
        player.stats.stamina = clamp(player.stats.stamina - JUMP_STAMINA_COST, 0, player.stats.maxStamina);
        if (!hasInput && probeStep.allowed && this.queries.getHeightAt(player.wx + fVec.fx * 0.85, player.wy + fVec.fy * 0.85) !== this.queries.getHeightAt(player.wx, player.wy)) {
          // Subtle ledge-hop impulse when standing right against a 1-level step
          player.vx += fVec.fx * 2.8;
          player.vy += fVec.fy * 2.8;
        }
        this.onFootstep('jump');
      } else {
        player.jumpBufferTimer = 0;
        this.onFootstep('jump_blocked');
      }
    }

    // Vertical physics
    if (player.isJumping) {
      player.wz += player.vz * dt;
      player.vz -= JUMP_GRAVITY * dt;
      if (player.wz <= targetGroundZ && player.vz <= 0) {
        player.wz = targetGroundZ;
        player.vz = 0;
        player.isJumping = false;
        player.landSquashTimer = 0.11;
        this.onLand?.(player, tile);
        if (inShallow || inDeep) {
          this.onFootstep('land_water');
        } else if (tile === TileId.SNOW || tile === TileId.ICE) {
          this.onFootstep('land_snow');
        } else if (
          tile === TileId.COBBLESTONE ||
          tile === TileId.SANDSTONE ||
          tile === TileId.STONE_STAIRS ||
          tile === TileId.COURTYARD_PAVER ||
          tile === TileId.CRACKED_SLATE
        ) {
          this.onFootstep('land_stone');
        } else {
          this.onFootstep('land_grass');
        }
      }
    } else {
      player.wz = lerp(player.wz, targetGroundZ, 1 - Math.exp(-16 * dt));
    }

    const { speedMult: equipSpeedMult, swimMult } = this.getClothingAndBuffSpeedMult(player);

    // Sprint & swimming stamina
    const canSprint = input.sprint && hasInput && player.stats.stamina > 2 && !player.isSwimming;
    player.isSprinting = canSprint;

    if (player.isSwimming && hasInput) {
      const swimDrain = STAMINA_SWIM_DRAIN / Math.max(1, swimMult);
      player.stats.stamina = clamp(player.stats.stamina - swimDrain * dt, 0, player.stats.maxStamina);
      this.swimSkillAccum += dt;
      if (this.swimSkillAccum >= 3.0) {
        this.swimSkillAccum -= 3.0;
        if (player.skills?.swimming) {
          player.skills.swimming.xp += 8;
          if (player.skills.swimming.xp >= player.skills.swimming.level * 50) {
            player.skills.swimming.xp -= player.skills.swimming.level * 50;
            player.skills.swimming.level += 1;
          }
        }
      }
    } else if (canSprint) {
      player.stats.stamina = clamp(
        player.stats.stamina - STAMINA_SPRINT_DRAIN * dt,
        0,
        player.stats.maxStamina
      );
    } else if (!player.isSwimming && !player.isJumping) {
      const regenMult = getStaminaRegenMultiplier(player);
      player.stats.stamina = clamp(
        player.stats.stamina + STAMINA_REGEN_RATE * regenMult * dt,
        0,
        player.stats.maxStamina
      );
    }

    if (player.isSwimming && player.stats.stamina <= 0.5) {
      player.stats.health = clamp(player.stats.health - SWIM_DROWN_HP_DRAIN * dt, 0, player.stats.maxHealth);
      if (this.drownWarnTimer <= 0) {
        this.drownWarnTimer = 3.5;
        player.hurtTimer = 0.2;
        this.onFootstep('damage');
      }
    }

    const wetness = this.world.getWetnessAt(Math.floor(player.wx), Math.floor(player.wy));
    let tileSpeedMult =
      tile === TileId.ICE
        ? 1.18
        : tile === TileId.SAND_SHORE
          ? 0.92
          : tile === TileId.SWAMP_MUD
            ? 0.82
            : tile === TileId.COBBLESTONE ||
                tile === TileId.DIRT_PATH ||
                tile === TileId.STONE_STAIRS ||
                tile === TileId.COURTYARD_PAVER ||
                tile === TileId.STEPPING_STONES
              ? 1.08
              : 1.0;

    if (player.ridingRaft) {
      tileSpeedMult = RAFT_WATER_SPEED_MULT;
    } else if (player.isSwimming) {
      tileSpeedMult = PLAYER_SWIM_SPEED_MULT * swimMult;
    } else if (player.inWater) {
      tileSpeedMult = PLAYER_WADE_SPEED_MULT * swimMult;
    }

    const survivalMult = getSurvivalSpeedMultiplier(player);

    const targetSpeed = hasInput
      ? PLAYER_BASE_SPEED *
        (canSprint ? PLAYER_SPRINT_MULT : 1) *
        tileSpeedMult *
        survivalMult *
        equipSpeedMult *
        Math.min(1, mag)
      : 0;

    const targetVx = dirX * targetSpeed;
    const targetVy = dirY * targetSpeed;

    const accel = hasInput ? (player.isJumping ? PLAYER_ACCEL * 0.65 : PLAYER_ACCEL) : tile === TileId.ICE || player.ridingRaft ? 4.5 : PLAYER_DECEL;
    const factor = 1 - Math.exp(-accel * dt);
    player.vx = lerp(player.vx, targetVx, factor);
    player.vy = lerp(player.vy, targetVy, factor);

    const speed = Math.hypot(player.vx, player.vy);
    player.isMoving = speed > 0.18;

    if (hasInput) {
      player.facing = angleToFacing(dirX, dirY);
    }

    if (speed > 0.01) {
      const airJumpActive = player.isJumping || player.wz - player.groundZ > 0.12;
      const moved = this.collision.moveWithSlide(
        player.wx,
        player.wy,
        player.vx * dt,
        player.vy * dt,
        undefined,
        true,
        airJumpActive
      );
      player.wx = moved.wx;
      player.wy = moved.wy;

      if (moved.blockedReason === 'need_jump' && this.cliffWarnTimer <= 0) {
        this.cliffWarnTimer = 2.4;
        this.onNotify?.('info', 'Ledge Ahead (1 Level)', 'Press Space or Jump button to hop up/down');
      } else if (moved.blockedReason === 'too_steep' && this.cliffWarnTimer <= 0) {
        this.cliffWarnTimer = 2.4;
        this.onNotify?.('warning', 'Too Steep (2+ Levels)', 'Find stairs or a 1-level ledge to jump');
      }
    }

    if (player.isMoving && !player.isJumping) {
      this.footstepTimer -= dt * (player.isSprinting ? 1.45 : player.ridingRaft ? 0.9 : 1);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = player.isSwimming ? 0.42 : 0.34;
        if (!player.inWater) {
          this.footprints.emitForPlayer(player, this.world);
        }
        this.onFootstep(this.getSurfaceFootstepSound(player, tile, wetness));
      }
    } else if (!player.isMoving) {
      this.footstepTimer = 0.08;
    }

    player.currentBiome = this.queries.getBiomeAt(player.wx, player.wy);
  }

  private getSurfaceFootstepSound(player: PlayerState, tile: TileId, wetness: number): string {
    if (player.ridingRaft) return 'water';
    if (player.isSwimming) return 'swim_stroke';
    if (player.inWater) return 'splash';
    if (tile === TileId.WOOD_BRIDGE || tile === TileId.WOOD_FLOOR_INTERIOR || tile === TileId.DOCK_PLANK) {
      return 'footstep_wood';
    }
    if (tile === TileId.SNOW || tile === TileId.ICE) return 'footstep_snow';
    if (tile === TileId.DESERT_SAND || tile === TileId.SAND_SHORE) return 'footstep_sand';
    if (
      tile === TileId.COBBLESTONE ||
      tile === TileId.SANDSTONE ||
      tile === TileId.STONE_STAIRS ||
      tile === TileId.COURTYARD_PAVER ||
      tile === TileId.CRACKED_SLATE ||
      tile === TileId.BASALT_ASH ||
      tile === TileId.STEPPING_STONES
    ) {
      return 'footstep_stone';
    }
    if (wetness > 0.35 || tile === TileId.DIRT_PATH || tile === TileId.SWAMP_MUD) return 'footstep_mud';
    return 'footstep_grass';
  }
}
