import { ITEM_DEFINITIONS } from '../config/items';
import { XP_REWARDS } from '../config/constants';
import { EventBus } from '../core/EventBus';
import {
  ItemId,
  PlayerState,
  VillagerEntity,
  WeatherData,
} from '../core/Types';
import { angleToFacing, dist2D } from '../utils/MathUtils';
import { getTimePhase, isPrecipitatingWeather } from '../world/EnvironmentSim';
import { WorldManager } from '../world/WorldManager';
import { InventorySystem } from './InventorySystem';
import { ProgressionSystem } from './ProgressionSystem';

export class VillagerSystem {
  constructor(
    private readonly world: WorldManager,
    private readonly inventory: InventorySystem,
    private readonly progression: ProgressionSystem,
    private readonly events: EventBus
  ) {}

  update(player: PlayerState, worldTime: number, weather: WeatherData, dt: number): void {
    const phase = getTimePhase(worldTime);
    const isNightOrMidnight = phase === 'NIGHT' || phase === 'MIDNIGHT';
    const isEvening = phase === 'EVENING';
    const badWeather =
      (weather.state === 'STORM' || weather.state === 'HEAVY_RAIN' || weather.state === 'SNOWSTORM') &&
      isPrecipitatingWeather(weather.state);

    // Light village lamps automatically in evening/night/midnight
    for (const s of this.world.structures.values()) {
      if (s.kind === 'village_lamp' || s.kind === 'village_house') {
        s.isActive = isEvening || isNightOrMidnight;
      }
    }

    // Check village discovery
    for (const v of this.world.villages.values()) {
      if (!v.discovered && dist2D(player.wx, player.wy, v.centerWx, v.centerWy) <= v.radius + 3.5) {
        v.discovered = true;
        if (!this.progression.state.discoveredVillages.includes(v.uid)) {
          this.progression.state.discoveredVillages.push(v.uid);
          this.progression.grantXp(player, XP_REWARDS.DISCOVER_VILLAGE, v.name);
        }
        this.events.emit('village:discovered', { uid: v.uid, name: v.name });
        this.events.emit('audio:play', { sound: 'levelup' });
        this.events.emit('ui:notify', {
          kind: 'discovery',
          title: `Discovered ${v.name}`,
          subtitle: 'Talk to villagers near stalls to trade',
        });
      }
    }

    // Update each villager's daily schedule & movement
    for (const npc of this.world.villagers) {
      if (dist2D(npc.wx, npc.wy, player.wx, player.wy) > 56) continue;
      npc.animTime += dt;
      npc.stateTimer -= dt;

      let goalX = npc.workWx;
      let goalY = npc.workWy;

      if (badWeather) {
        npc.scheduleState = 'sheltering';
        goalX = npc.homeWx;
        goalY = npc.homeWy;
      } else if (isNightOrMidnight) {
        goalX = npc.homeWx;
        goalY = npc.homeWy;
        npc.scheduleState = dist2D(npc.wx, npc.wy, npc.homeWx, npc.homeWy) < 0.7 ? 'sleeping' : 'going_home';
      } else {
        // Morning / Afternoon / Evening work or brief stroll
        if (npc.stateTimer <= 0) {
          if (npc.scheduleState === 'working') {
            npc.scheduleState = 'wandering';
            npc.stateTimer = 3.0;
          } else {
            npc.scheduleState = 'working';
            npc.stateTimer = 6.5;
          }
        }
        if (npc.scheduleState === 'wandering') {
          const ang = ((npc.animTime * 0.6) % (Math.PI * 2));
          goalX = npc.workWx + Math.cos(ang) * 1.4;
          goalY = npc.workWy + Math.sin(ang) * 1.4;
        }
      }

      const d = dist2D(npc.wx, npc.wy, goalX, goalY);
      if (d > 0.25) {
        const dx = goalX - npc.wx;
        const dy = goalY - npc.wy;
        const speed = npc.scheduleState === 'sheltering' ? 2.1 : 1.35;
        npc.vx = (dx / d) * speed;
        npc.vy = (dy / d) * speed;
        npc.wx += npc.vx * dt;
        npc.wy += npc.vy * dt;
        npc.facing = angleToFacing(npc.vx, npc.vy);
      } else {
        npc.vx = 0;
        npc.vy = 0;
      }
    }
  }

  getGreeting(npc: VillagerEntity, worldTime: number, weather: WeatherData): string {
    const phase = getTimePhase(worldTime);
    if (npc.scheduleState === 'sleeping') {
      return `"Mmm... closing up for the night, traveler. Still need something quick?"`;
    }
    if (npc.scheduleState === 'sheltering' || weather.state === 'STORM' || weather.state === 'HEAVY_RAIN') {
      return `"Wild weather out there! Step inside and stock up while the storm passes."`;
    }
    if (phase === 'MORNING') {
      return `"Bright morning in the frontier! Fresh goods ready for trade."`;
    }
    if (phase === 'EVENING') {
      return `"Sun's dipping low — grab a lantern, wood, or hot meal before dark."`;
    }
    return `"Good day, explorer! Looking to buy supplies or sell what you've gathered?"`;
  }

  buyFromVillager(player: PlayerState, npc: VillagerEntity, offerId: string): { ok: boolean; message: string } {
    const offer = npc.offers.find((o) => o.id === offerId);
    if (!offer) return { ok: false, message: 'Offer unavailable' };
    if (offer.stock <= 0) return { ok: false, message: 'Out of stock' };
    if (player.coins < offer.buyPrice) {
      return { ok: false, message: `Need ${offer.buyPrice} Coins` };
    }
    if (!this.inventory.canAddItem(player.inventory, offer.itemId, 1)) {
      return { ok: false, message: 'Backpack is full' };
    }

    player.coins -= offer.buyPrice;
    offer.stock -= 1;
    this.inventory.addItem(player.inventory, offer.itemId, 1);
    this.progression.grantXp(player, XP_REWARDS.TRADE, 'Village Trade');
    this.events.emit('trade:completed', {
      itemId: offer.itemId,
      count: 1,
      coinsDelta: -offer.buyPrice,
    });
    this.events.emit('audio:play', { sound: 'trade' });
    return {
      ok: true,
      message: `Bought ${ITEM_DEFINITIONS[offer.itemId].name} (-${offer.buyPrice}c)`,
    };
  }

  sellToVillager(player: PlayerState, npc: VillagerEntity, itemId: ItemId, count = 1): { ok: boolean; message: string } {
    if (count <= 0) return { ok: false, message: 'Invalid quantity' };
    const def = ITEM_DEFINITIONS[itemId];
    const offer = npc.offers.find((o) => o.itemId === itemId);
    const unitPrice = offer ? offer.sellPrice : (def.sellPrice ?? 1);
    if (!this.inventory.hasItems(player.inventory, itemId, count)) {
      return { ok: false, message: `Not enough ${def.name}` };
    }

    this.inventory.consumeItem(player.inventory, itemId, count);
    const earned = unitPrice * count;
    player.coins += earned;
    if (offer) {
      offer.stock = Math.min(offer.maxStock + 8, offer.stock + count);
    }
    this.progression.grantXp(player, XP_REWARDS.TRADE, 'Village Trade');
    this.events.emit('trade:completed', {
      itemId,
      count,
      coinsDelta: earned,
    });
    this.events.emit('audio:play', { sound: 'trade' });
    return {
      ok: true,
      message: `Sold ${count}× ${def.name} (+${earned}c)`,
    };
  }
}
