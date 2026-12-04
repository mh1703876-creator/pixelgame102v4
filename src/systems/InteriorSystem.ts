import { PLAYER_BASE_SPEED } from '../config/constants';
import { EventBus } from '../core/EventBus';
import { ActiveInteriorState, InputState, InteractionTarget, PlayerState } from '../core/Types';
import { createDefaultTentInterior } from '../entities/Structure';
import { angleToFacing, clamp, dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';

export const INTERIOR_ROOM_SIZE = 6; // 6x6 walkable isometric grid (0..5)

export interface InteriorObject {
  id: 'bed' | 'lantern' | 'chest' | 'table' | 'exit';
  label: string;
  ix: number;
  iy: number;
  blocksMovement: boolean;
}

export const TENT_INTERIOR_OBJECTS: InteriorObject[] = [
  { id: 'bed', label: 'Sleep & Rest', ix: 1.4, iy: 1.4, blocksMovement: true },
  { id: 'lantern', label: 'Toggle Lantern', ix: 4.5, iy: 1.3, blocksMovement: true },
  { id: 'table', label: 'Field Table', ix: 2.8, iy: 2.3, blocksMovement: true },
  { id: 'chest', label: 'Storage Trunk', ix: 4.5, iy: 3.6, blocksMovement: true },
  { id: 'exit', label: 'Exit', ix: 2.9, iy: 5.1, blocksMovement: false },
];

export class InteriorSystem {
  public active: ActiveInteriorState | null = null;
  private sleepTransitionTimer = 0;

  constructor(
    private readonly world: WorldManager,
    private readonly events: EventBus
  ) {}

  get isInside(): boolean {
    return this.active !== null;
  }

  get fadeAlpha(): number {
    if (this.sleepTransitionTimer <= 0) return 0;
    return clamp(Math.sin((this.sleepTransitionTimer / 0.8) * Math.PI), 0, 0.85);
  }

  enterTent(player: PlayerState, tentUid: string): boolean {
    const struct = this.world.structures.get(tentUid);
    if (!struct || (struct.kind !== 'tent' && struct.kind !== 'cottage')) return false;
    if (!struct.tentInterior) {
      struct.tentInterior = createDefaultTentInterior();
    }

    const kind: 'tent' | 'cottage' = struct.kind === 'cottage' ? 'cottage' : 'tent';
    this.active = {
      structureUid: tentUid,
      kind,
      returnWx: player.wx,
      returnWy: player.wy,
      playerIx: 2.9,
      playerIy: 4.3,
      facing: 'N',
    };
    player.inShelter = true;
    this.events.emit('interior:entered', { structureUid: tentUid });
    this.events.emit('audio:play', { sound: 'tent_enter' });
    this.events.emit('ui:notify', {
      kind: 'info',
      title: kind === 'cottage' ? 'Entered Timber Cottage' : 'Entered Explorer Tent',
      subtitle: 'Warm, quiet & sheltered from storms',
    });
    return true;
  }

  exitInterior(player: PlayerState): boolean {
    if (!this.active) return false;
    const uid = this.active.structureUid;
    player.wx = this.active.returnWx;
    player.wy = this.active.returnWy;
    player.vx = 0;
    player.vy = 0;
    this.active = null;
    this.events.emit('interior:exited', { structureUid: uid });
    this.events.emit('audio:play', { sound: 'tent_enter' });
    return true;
  }

  update(player: PlayerState, input: InputState, dt: number): void {
    if (!this.active) return;

    if (this.sleepTransitionTimer > 0) {
      this.sleepTransitionTimer = Math.max(0, this.sleepTransitionTimer - dt);
    }

    const rawX = input.moveX + input.moveY;
    const rawY = input.moveY - input.moveX;
    const mag = Math.hypot(rawX, rawY);
    const hasInput = mag > 0.05;

    if (hasInput) {
      const dirX = rawX / mag;
      const dirY = rawY / mag;
      const speed = PLAYER_BASE_SPEED * 0.85 * Math.min(1, mag);
      this.active.facing = angleToFacing(dirX, dirY);
      player.facing = this.active.facing;
      player.isMoving = true;
      player.animTime += dt;
      player.animState = 'walk';

      const nx = clamp(this.active.playerIx + dirX * speed * dt, 0.75, INTERIOR_ROOM_SIZE - 0.75);
      const ny = clamp(this.active.playerIy + dirY * speed * dt, 0.75, INTERIOR_ROOM_SIZE - 0.55);

      if (!this.isInteriorBlocked(nx, this.active.playerIy)) {
        this.active.playerIx = nx;
      }
      if (!this.isInteriorBlocked(this.active.playerIx, ny)) {
        this.active.playerIy = ny;
      }
    } else {
      player.isMoving = false;
      player.animState = 'idle';
      player.animTime += dt;
    }

    const tent = this.world.structures.get(this.active.structureUid);
    const baseWarm = this.active.kind === 'cottage' ? 12 : 7;
    const warmBoost = tent?.tentInterior?.lanternOn ? baseWarm + 7 : baseWarm;
    player.inShelter = true;
    player.stats.warmth = clamp(player.stats.warmth + warmBoost * dt, 0, player.stats.maxWarmth);
    player.stats.stamina = clamp(player.stats.stamina + 25 * dt, 0, player.stats.maxStamina);

    player.interactionTarget = this.findInteriorTarget();
  }

  private isInteriorBlocked(ix: number, iy: number): boolean {
    for (const obj of TENT_INTERIOR_OBJECTS) {
      if (!obj.blocksMovement) continue;
      if (dist2D(ix, iy, obj.ix, obj.iy) < 0.65) {
        return true;
      }
    }
    return false;
  }

  findInteriorTarget(): InteractionTarget | null {
    if (!this.active) return null;
    let best: InteriorObject | null = null;
    let bestD = Infinity;
    for (const obj of TENT_INTERIOR_OBJECTS) {
      const d = dist2D(this.active.playerIx, this.active.playerIy, obj.ix, obj.iy);
      if (d <= 1.45 && d < bestD) {
        bestD = d;
        best = obj;
      }
    }
    if (!best) return null;

    const kindMap: Record<InteriorObject['id'], InteractionTarget['kind']> = {
      bed: 'interior_bed',
      lantern: 'interior_lantern',
      chest: 'interior_chest',
      table: 'none',
      exit: 'interior_exit',
    };
    return {
      kind: kindMap[best.id],
      label: best.id === 'exit' ? (this.active.kind === 'cottage' ? 'Exit Cottage' : 'Exit Tent') : best.label,
      wx: best.ix,
      wy: best.iy,
      structureUid: this.active.structureUid,
      distance: bestD,
    };
  }

  interactInterior(
    player: PlayerState,
    worldTimeObj: { worldTime: number; dayCount: number }
  ): boolean {
    if (!this.active) return false;
    const target = this.findInteriorTarget();
    if (!target || target.kind === 'none') return false;

    const tent = this.world.structures.get(this.active.structureUid);
    if (!tent) {
      return this.exitInterior(player);
    }
    if (!tent.tentInterior) tent.tentInterior = createDefaultTentInterior();

    switch (target.kind) {
      case 'interior_exit':
        return this.exitInterior(player);

      case 'interior_lantern':
        tent.tentInterior.lanternOn = !tent.tentInterior.lanternOn;
        this.events.emit('audio:play', { sound: 'ui' });
        this.events.emit('ui:notify', {
          kind: 'info',
          title: tent.tentInterior.lanternOn ? 'Interior Lantern Lit' : 'Interior Lantern Dimmed',
        });
        return true;

      case 'interior_chest':
        this.events.emit('ui:openPanel', { panel: 'tent_chest', chestUid: tent.uid });
        this.events.emit('audio:play', { sound: 'chest_open' });
        return true;

      case 'interior_bed': {
        this.sleepTransitionTimer = 0.8;
        player.stats.sleep = player.stats.maxSleep;
        player.stats.warmth = player.stats.maxWarmth;
        player.stats.stamina = player.stats.maxStamina;
        player.stats.health = clamp(player.stats.health + (this.active.kind === 'cottage' ? 45 : 25), 0, player.stats.maxHealth);

        const prev = worldTimeObj.worldTime;
        if (prev >= 17 / 24 || prev < 6 / 24) {
          if (prev >= 17 / 24) worldTimeObj.dayCount += 1;
          worldTimeObj.worldTime = 6.5 / 24;
          player.nightsSurvived += 1;
        } else {
          const next = prev + 0.25;
          if (next >= 1) worldTimeObj.dayCount += 1;
          worldTimeObj.worldTime = next % 1;
        }

        player.respawnWx = this.active.returnWx;
        player.respawnWy = this.active.returnWy;

        this.events.emit('audio:play', { sound: 'sleep' });
        this.events.emit('ui:notify', {
          kind: 'discovery',
          title: 'Rested Deeply',
          subtitle: 'Energy & Warmth fully restored',
        });
        return true;
      }

      default:
        return false;
    }
  }
}
