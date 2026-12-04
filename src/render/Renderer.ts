import { ATLAS_SCALE, CHUNK_SIZE, HALF_H, HALF_W, TILE_H, TILE_W } from '../config/constants';
import { STRUCTURE_DEFINITIONS } from '../config/structures';
import {
  ActiveInteriorState,
  CameraState,
  ChunkData,
  DroppedItem,
  Footprint,
  Particle,
  PixelDensityMode,
  PlayerState,
  SeasonKind,
  TileId,
  VillagerEntity,
  WeatherData,
  WildlifeEntity,
  WorldStructure,
} from '../core/Types';
import { NODE_SPECS, getNodeDamageStage } from '../entities/ResourceNode';
import { WILDLIFE_SPECS } from '../entities/Wildlife';
import { getSleepDeprivationStage } from '../systems/SurvivalSystem';
import { INTERIOR_ROOM_SIZE, TENT_INTERIOR_OBJECTS } from '../systems/InteriorSystem';
import { DeviceProfile } from '../utils/DeviceCapabilities';
import { chunkKey } from '../utils/Hash';
import { dist2D } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';
import { AnimationSystem } from './AnimationSystem';
import { AtmosphereRender } from './AtmosphereRender';
import {
  CHUNK_CANVAS_H,
  CHUNK_CANVAS_W,
  CHUNK_ORIGIN_X,
  CHUNK_ORIGIN_Y,
  ChunkCache,
  getEffectiveSurfaceHeight,
} from './ChunkCache';
import { screenToWorld, worldToScreen } from './IsoMath';
import { LightingSystem, LightSource } from './LightingSystem';
import { PALETTE } from './PixelArtPalette';
import { PixelSpriteAtlas } from './PixelSpriteAtlas';

interface Renderable {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

export interface BuildPreviewState {
  active: boolean;
  wx: number;
  wy: number;
  valid: boolean;
  label: string;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;

  public readonly atlas = new PixelSpriteAtlas();
  public readonly chunkCache = new ChunkCache(this.atlas);
  public readonly anim = new AnimationSystem();
  private readonly atmosphere = new AtmosphereRender();
  private readonly lighting = new LightingSystem();

  private renderables: Renderable[] = [];
  private lights: LightSource[] = [];
  public visibleChunkCount = 0;
  private currentSeason: SeasonKind = 'SPRING';
  private currentDensity: PixelDensityMode = 'ultra';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private profile: DeviceProfile
  ) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = context;
    this.resize();
  }

  applySeasonAndDensity(season: SeasonKind, density: PixelDensityMode, world: WorldManager): void {
    let invalidated = false;
    if (season !== this.currentSeason) {
      this.currentSeason = season;
      this.atlas.setSeason(season);
      invalidated = true;
    }
    if (density !== this.currentDensity) {
      this.currentDensity = density;
      this.chunkCache.setPixelDensity(density);
      invalidated = true;
    }
    if (invalidated) {
      this.chunkCache.clear();
      for (const ch of world.chunks.values()) {
        ch.dirtyRender = true;
      }
    }
  }

  updateProfile(profile: DeviceProfile): void {
    this.profile = profile;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.profile.maxDpr);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  getViewportSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  render(
    world: WorldManager,
    player: PlayerState,
    camera: CameraState,
    worldTime: number,
    weather: WeatherData,
    droppedItems: readonly DroppedItem[],
    particles: readonly Particle[],
    wildlife: readonly WildlifeEntity[],
    villagers: readonly VillagerEntity[],
    footprints: readonly Footprint[],
    buildPreview: BuildPreviewState | null,
    timeOffset: { ox: number; oy: number },
    showPlayer: boolean
  ): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const centerX = this.width * 0.5 + timeOffset.ox;
    const centerY = this.height * 0.5 + timeOffset.oy;
    const zoom = camera.zoom;

    ctx.fillStyle = '#142636';
    ctx.fillRect(0, 0, this.width, this.height);

    // Wide margin so elevated tier-4 peaks & cliffs on screen borders never cull early
    const topLeft = screenToWorld(0, 0, camera, centerX, centerY, 4);
    const topRight = screenToWorld(this.width, 0, camera, centerX, centerY, 4);
    const botLeft = screenToWorld(0, this.height, camera, centerX, centerY, -1);
    const botRight = screenToWorld(this.width, this.height, camera, centerX, centerY, -1);

    const minWx = Math.floor(Math.min(topLeft.wx, topRight.wx, botLeft.wx, botRight.wx)) - 4;
    const maxWx = Math.ceil(Math.max(topLeft.wx, topRight.wx, botLeft.wx, botRight.wx)) + 4;
    const minWy = Math.floor(Math.min(topLeft.wy, topRight.wy, botLeft.wy, botRight.wy)) - 4;
    const maxWy = Math.ceil(Math.max(topLeft.wy, topRight.wy, botLeft.wy, botRight.wy)) + 4;

    const minCx = Math.floor(minWx / CHUNK_SIZE);
    const maxCx = Math.floor(maxWx / CHUNK_SIZE);
    const minCy = Math.floor(minWy / CHUNK_SIZE);
    const maxCy = Math.floor(maxWy / CHUNK_SIZE);

    const visibleChunks: ChunkData[] = [];
    const loadedKeys = new Set<string>();
    for (const key of world.chunks.keys()) loadedKeys.add(key);
    this.chunkCache.pruneUnloaded(loadedKeys);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = world.chunks.get(chunkKey(cx, cy));
        if (chunk) visibleChunks.push(chunk);
      }
    }
    visibleChunks.sort((a, b) => (a.cx + a.cy) - (b.cx + b.cy));
    this.visibleChunkCount = visibleChunks.length;

    const sunShiftX = Math.sin((worldTime - 0.5) * Math.PI * 2) * 3.0;

    // LAYER 1: Cached Static Elevated Terrain with Cliff Strata & Sunken Water Rims
    for (const chunk of visibleChunks) {
      const originScreen = worldToScreen(
        chunk.cx * CHUNK_SIZE,
        chunk.cy * CHUNK_SIZE,
        camera,
        centerX,
        centerY,
        0
      );
      const canvas = this.chunkCache.getChunkCanvas(chunk, world);
      ctx.drawImage(
        canvas,
        Math.floor(originScreen.x - CHUNK_ORIGIN_X * zoom),
        Math.floor(originScreen.y - CHUNK_ORIGIN_Y * zoom),
        Math.ceil(CHUNK_CANVAS_W * zoom) + 1,
        Math.ceil(CHUNK_CANVAS_H * zoom) + 1
      );
    }

    // LAYER 2: Dynamic Water Animation, Waterfalls, Rain Ripples, Wetness/Puddles, Snow Cover
    const waterFrame = this.anim.getWaterFrame();
    const isRaining = weather.precipitation === 'RAIN' && weather.intensity > 0.1;

    for (const chunk of visibleChunks) {
      const baseWx = chunk.cx * CHUNK_SIZE;
      const baseWy = chunk.cy * CHUNK_SIZE;
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const ty = baseWy + ly;
        if (ty < minWy || ty > maxWy) continue;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const tx = baseWx + lx;
          if (tx < minWx || tx > maxWx) continue;
          const idx = ly * CHUNK_SIZE + lx;
          const tile = chunk.tiles[idx] as TileId;
          const tileH = chunk.heights ? chunk.heights[idx] : 1;
          const wetness = chunk.wetness[idx];
          const snow = chunk.snowCover[idx];

          if (tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER || tile === TileId.LAVA_CRUST) {
            const effH = getEffectiveSurfaceHeight(tile, tileH);
            const sp = worldToScreen(tx, ty, camera, centerX, centerY, effH);
            if (waterFrame !== 0) {
              const sprite = this.atlas.getTileSprite(tile, 0, waterFrame);
              ctx.drawImage(
                sprite,
                Math.round(sp.x - HALF_W * zoom),
                Math.round(sp.y),
                Math.round(TILE_W * zoom),
                Math.round((TILE_H + 10) * zoom)
              );
            }
            if (tile === TileId.LAVA_CRUST) {
              if (((tx + ty) & 1) === 0) {
                this.lights.push({
                  screenX: sp.x,
                  screenY: sp.y + HALF_H * zoom,
                  radiusPx: 92 * zoom,
                  color: 'rgba(255, 112, 34, 0.24)',
                  intensity: 0.9,
                });
              }
            } else {
              // Diagonal sunlit caustic shafts across crystal shallow lakes
              if (
                tile === TileId.SHALLOW_WATER &&
                weather.intensity < 0.3 &&
                worldTime >= 0.28 &&
                worldTime <= 0.72 &&
                ((tx * 7 + ty * 11) % 9) === 0
              ) {
                ctx.save();
                ctx.fillStyle = 'rgba(205, 252, 255, 0.14)';
                ctx.beginPath();
                ctx.moveTo(sp.x - 10 * zoom, sp.y - 2 * zoom);
                ctx.lineTo(sp.x + 2 * zoom, sp.y - 2 * zoom);
                ctx.lineTo(sp.x + 14 * zoom, sp.y + 22 * zoom);
                ctx.lineTo(sp.x + 2 * zoom, sp.y + 22 * zoom);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }

              // Waterfalls on height drops into water
              const nTile = world.getLoadedTileAt(tx, ty - 1);
              const nH = world.getLoadedHeightAt(tx, ty - 1);
              if (
                nTile !== null &&
                (nTile === TileId.SHALLOW_WATER || nTile === TileId.DEEP_WATER) &&
                nH > tileH
              ) {
                this.drawWaterfallCascade(ctx, sp.x + 12 * zoom, sp.y - 4 * zoom, zoom, this.anim.elapsed);
              }
              // Raindrop splash rings on water
              if (isRaining && ((tx * 13 + ty * 7 + waterFrame) % 7) === 0) {
                ctx.strokeStyle = 'rgba(220, 245, 255, 0.55)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(sp.x, sp.y + HALF_H * zoom, (3 + waterFrame) * zoom, (1.5 + waterFrame * 0.5) * zoom, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              // Midnight starlight water glint
              if ((worldTime >= 0.8 || worldTime <= 0.2) && ((tx * 19 + ty * 29 + waterFrame) % 13) === 0) {
                ctx.fillStyle = 'rgba(235, 248, 255, 0.72)';
                ctx.fillRect(Math.round(sp.x + (waterFrame - 1) * 2 * zoom), Math.round(sp.y + HALF_H * zoom), Math.max(1, Math.round(1.5 * zoom)), Math.max(1, Math.round(1.5 * zoom)));
              }
            }
          } else {
            if (wetness > 0.22 && tile !== TileId.WOOD_BRIDGE && tile !== TileId.DOCK_PLANK && tile !== TileId.ICE) {
              const sp = worldToScreen(tx, ty, camera, centerX, centerY, tileH);
              this.drawDiamondTint(ctx, sp.x, sp.y, zoom, `rgba(18, 28, 38, ${(wetness - 0.18) * 0.28})`);
              if (wetness > 0.56 && ((tx * 17 + ty * 31) & 3) === 0) {
                ctx.fillStyle = `rgba(105, 165, 205, ${(wetness - 0.5) * 0.42})`;
                ctx.beginPath();
                ctx.ellipse(sp.x, sp.y + HALF_H * zoom, 8 * zoom, 3.5 * zoom, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            if (snow > 0.18 && tile !== TileId.SNOW && tile !== TileId.ICE) {
              const sp = worldToScreen(tx, ty, camera, centerX, centerY, tileH);
              this.drawDiamondTint(ctx, sp.x, sp.y, zoom, `rgba(240, 248, 255, ${snow * 0.62})`);
            }
          }
        }
      }
    }

    // Subtle drifting cloud shadows over ground
    this.atmosphere.renderCloudShadows(ctx, this.width, this.height, worldTime, weather, this.anim.elapsed, camera.x, camera.y);

    // LAYER 2.5: Ground Footprints (elevation-aware)
    this.drawFootprints(ctx, footprints, world, camera, centerX, centerY, zoom);

    // Player screen bounding box for behind-object occlusion translucency + silhouette highlight
    const playerDepth = player.wx + player.wy;
    const pScreen = worldToScreen(player.wx, player.wy, camera, centerX, centerY, player.wz ?? 1);
    const pBox = {
      x1: pScreen.x - 9 * zoom,
      y1: pScreen.y - 24 * zoom,
      x2: pScreen.x + 9 * zoom,
      y2: pScreen.y + 3 * zoom,
    };
    let playerOccluded = false;

    const overlapsPlayer = (rx: number, ry: number, rw: number, rh: number, objDepth: number): boolean => {
      if (!showPlayer || objDepth <= playerDepth + 0.05) return false;
      return !(rx + rw < pBox.x1 || rx > pBox.x2 || ry + rh < pBox.y1 || ry > pBox.y2);
    };

    this.renderables.length = 0;
    this.lights.length = 0;
    const fireFrame = this.anim.getFireFrame();

    // Structures
    for (const s of world.structures.values()) {
      if (s.wx < minWx - 1 || s.wx > maxWx + 1 || s.wy < minWy - 1 || s.wy > maxWy + 1) continue;
      const def = STRUCTURE_DEFINITIONS[s.kind];
      const sh = world.getLoadedHeightAt(s.wx, s.wy);
      const sp = worldToScreen(s.wx, s.wy, camera, centerX, centerY, sh);

      if (def.isFloor) {
        const grown = s.kind === 'farm' ? (s.growthTimer ?? 0) <= 0 : true;
        const sprite = this.atlas.getStructureSprite(s.kind, s.isActive, fireFrame, grown, s.cropKind ?? 'berry');
        ctx.drawImage(
          sprite,
          Math.round(sp.x - HALF_W * zoom),
          Math.round(sp.y - HALF_H * zoom),
          Math.round(TILE_W * zoom),
          Math.round((TILE_H + 6) * zoom)
        );
        continue;
      }

      if (def.lightRadius > 0 && s.isActive) {
        const pulse = s.kind === 'campfire' || s.kind === 'furnace' ? Math.sin(this.anim.elapsed * 9 + s.wx) * 6 : 0;
        this.lights.push({
          screenX: sp.x,
          screenY: sp.y - 12 * zoom,
          radiusPx: (def.lightRadius * 48 + pulse) * zoom,
          color:
            s.kind === 'beacon' || s.kind === 'waystone'
              ? 'rgba(85, 225, 255, 0.22)'
              : 'rgba(255, 165, 65, 0.22)',
          intensity: 0.96,
        });
      }

      const depth = s.wx + s.wy;
      const canFade =
        s.kind === 'cottage' ||
        s.kind === 'village_house' ||
        s.kind === 'windmill' ||
        s.kind === 'shelter' ||
        s.kind === 'tent' ||
        s.kind === 'wall' ||
        s.kind === 'stone_wall' ||
        s.kind === 'gazebo' ||
        s.kind === 'livestock_barn';

      this.renderables.push({
        depth,
        draw: (c) => {
          const sprite = this.atlas.getStructureSprite(s.kind, s.isActive, fireFrame, true);
          const w = (sprite.width / ATLAS_SCALE) * zoom;
          const h = (sprite.height / ATLAS_SCALE) * zoom;
          const dx = Math.round(sp.x - w * 0.5);
          const dy = Math.round(sp.y - h + 8 * zoom);

          const occludes = canFade && overlapsPlayer(dx, dy, w, h, depth);
          if (occludes) playerOccluded = true;

          c.save();
          if (occludes) c.globalAlpha = 0.36;
          if (s.rotation === 1 || s.rotation === 3) {
            c.translate(Math.round(sp.x), dy);
            c.scale(-1, 1);
            c.drawImage(sprite, Math.round(-w * 0.5), 0, Math.round(w), Math.round(h));
          } else {
            c.drawImage(sprite, dx, dy, Math.round(w), Math.round(h));
          }

          // Animated swimming koi inside octagonal koi_pond
          if (s.kind === 'koi_pond') {
            const koiColors = ['#f56a28', '#fff5ea', '#eb4d2c'];
            for (let k = 0; k < 3; k++) {
              const ang = this.anim.elapsed * (0.9 + k * 0.25) + k * 2.1 + s.wx;
              const kx = sp.x + Math.cos(ang) * (10 - k * 2) * zoom;
              const ky = dy + h * 0.45 + Math.sin(ang * 1.2) * 4.5 * zoom;
              c.fillStyle = koiColors[k];
              c.fillRect(Math.round(kx - 2 * zoom), Math.round(ky - 1 * zoom), Math.max(2, Math.round(4 * zoom)), Math.max(2, Math.round(2 * zoom)));
              c.fillStyle = '#ffffff';
              c.fillRect(Math.round(kx), Math.round(ky - 1 * zoom), Math.max(1, Math.round(1.5 * zoom)), Math.max(1, Math.round(1.5 * zoom)));
            }
          }

          // Floating signpost text plaque
          if (s.kind === 'signpost' && s.signText) {
            c.font = '600 10px system-ui, sans-serif';
            c.textAlign = 'center';
            const tw = c.measureText(s.signText).width + 10;
            c.fillStyle = 'rgba(20, 26, 24, 0.78)';
            c.fillRect(sp.x - tw * 0.5, dy - 16 * zoom, tw, 15);
            c.fillStyle = '#f5ecd7';
            c.fillText(s.signText, sp.x, dy - 5 * zoom);
          }

          // Chimney smoke puff hint on active cottages & lit furnaces
          if ((s.kind === 'cottage' || s.kind === 'village_house' || s.kind === 'furnace') && s.isActive) {
            const drift = (this.anim.elapsed * 14 + s.wx * 5) % 24;
            c.fillStyle = `rgba(225, 232, 238, ${0.42 * (1 - drift / 24)})`;
            c.beginPath();
            c.arc(sp.x + 14 * zoom, dy + 6 * zoom - drift * zoom, (3 + drift * 0.14) * zoom, 0, Math.PI * 2);
            c.fill();
          }

          c.restore();
        },
      });
    }

    // Building placement preview overlay
    if (buildPreview && buildPreview.active) {
      const tx = Math.floor(buildPreview.wx);
      const ty = Math.floor(buildPreview.wy);
      const bh = world.getLoadedHeightAt(tx, ty);
      const sp = worldToScreen(tx, ty, camera, centerX, centerY, bh);
      this.drawDiamondOutline(
        ctx,
        sp.x,
        sp.y,
        zoom,
        buildPreview.valid ? 'rgba(92, 235, 145, 0.35)' : 'rgba(245, 78, 78, 0.35)',
        buildPreview.valid ? '#63f598' : '#ff6b6b'
      );
    }

    // Collect Resource Nodes & Landmarks
    for (const chunk of visibleChunks) {
      if (chunk.landmark) {
        const lm = chunk.landmark;
        if (lm.wx >= minWx && lm.wx <= maxWx && lm.wy >= minWy && lm.wy <= maxWy) {
          const lmh = world.getLoadedHeightAt(lm.wx, lm.wy);
          const sp = worldToScreen(lm.wx + 0.5, lm.wy + 0.5, camera, centerX, centerY, lmh);
          this.renderables.push({
            depth: lm.wx + lm.wy + 1,
            draw: (c) => {
              const sprite = this.atlas.getLandmarkSprite(lm.kind, lm.looted);
              const w = (sprite.width / ATLAS_SCALE) * zoom;
              const h = (sprite.height / ATLAS_SCALE) * zoom;
              c.drawImage(sprite, Math.round(sp.x - w * 0.5), Math.round(sp.y - h + 10 * zoom), Math.round(w), Math.round(h));
            },
          });
        }
      }

      for (const node of chunk.nodes.values()) {
        if (node.wx < minWx || node.wx > maxWx || node.wy < minWy || node.wy > maxWy) continue;
        const nh = world.getLoadedHeightAt(node.wx, node.wy);
        const effH =
          node.kind === 'lily_pad' ||
          node.kind === 'reeds' ||
          node.kind === 'lotus_cluster' ||
          node.kind === 'submerged_boulder'
            ? nh - 0.35
            : nh;
        const sp = worldToScreen(node.wx, node.wy, camera, centerX, centerY, effH);
        const spec = NODE_SPECS[node.kind];

        if (node.kind === 'ice_crystal' && node.harvestable) {
          this.lights.push({
            screenX: sp.x,
            screenY: sp.y - 12 * zoom,
            radiusPx: 95 * zoom,
            color: 'rgba(110, 225, 255, 0.14)',
            intensity: 0.7,
          });
        }

        const shakeX = node.shakeTimer > 0 ? Math.sin(node.shakeTimer * 65) * 3.5 * zoom : 0;
        const sway =
          node.harvestable && (node.kind === 'tall_grass' || node.kind === 'ferns' || spec.isTree)
            ? this.anim.getSwayOffset(node.wx + node.wy) * 0.6 * zoom
            : 0;
        const depth = node.wx + node.wy;

        this.renderables.push({
          depth,
          draw: (c) => {
            if (!node.harvestable && (node.fallTimer ?? 0) > 0 && spec.isTree) {
              const t = 1 - (node.fallTimer ?? 0) / 0.42;
              const fullSprite = this.atlas.getNodeSprite(node.kind, true, 3, false, node.variant);
              const w = (fullSprite.width / ATLAS_SCALE) * zoom;
              const h = (fullSprite.height / ATLAS_SCALE) * zoom;
              c.save();
              c.globalAlpha = Math.max(0.15, 1 - t * 0.85);
              c.translate(sp.x, sp.y + 4 * zoom);
              c.rotate(t * 1.28);
              c.drawImage(fullSprite, -w * 0.5, -h + 6 * zoom, w, h);
              c.restore();
            }

            const damageStage = getNodeDamageStage(node);
            const sprite = this.atlas.getNodeSprite(
              node.kind,
              node.harvestable,
              damageStage,
              node.fruitReady ?? true,
              node.variant
            );
            const w = (sprite.width / ATLAS_SCALE) * zoom;
            const h = (sprite.height / ATLAS_SCALE) * zoom;
            const drawX = Math.round(sp.x - w * 0.5 + shakeX + sway);
            const drawY = Math.round(sp.y - h + 10 * zoom);

            // Fade tall trees / canopies if standing directly in front of and overlapping player
            const occludes = node.harvestable && spec.isTree && overlapsPlayer(drawX + 6 * zoom, drawY, w - 12 * zoom, h - 8 * zoom, depth);
            if (occludes) playerOccluded = true;

            c.save();
            if (occludes) c.globalAlpha = 0.36;
            c.drawImage(sprite, drawX, drawY, Math.round(w), Math.round(h));
            c.restore();

            if (node.flashTimer > 0) {
              c.fillStyle = 'rgba(255,255,255,0.45)';
              c.fillRect(drawX + w * 0.25, drawY + h * 0.2, w * 0.5, h * 0.6);
            }

            if (node.harvestable && node.hp < node.maxHp) {
              const barW = 28 * zoom;
              const barH = 4 * zoom;
              const bx = sp.x - barW * 0.5;
              const by = drawY - 4 * zoom;
              c.fillStyle = 'rgba(15, 20, 18, 0.8)';
              c.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
              c.fillStyle = '#e8c456';
              c.fillRect(bx, by, barW * (node.hp / node.maxHp), barH);
            }
          },
        });
      }
    }

    // Villagers
    for (const npc of villagers) {
      if (npc.wx < minWx || npc.wx > maxWx || npc.wy < minWy || npc.wy > maxWy) continue;
      const nh = world.getLoadedHeightAt(npc.wx, npc.wy);
      const sp = worldToScreen(npc.wx, npc.wy, camera, centerX, centerY, nh);
      const isClose = dist2D(player.wx, player.wy, npc.wx, npc.wy) <= 3.5;
      this.renderables.push({
        depth: npc.wx + npc.wy,
        draw: (c) => {
          this.atlas.drawVillager(
            c,
            sp.x,
            sp.y,
            zoom,
            npc.facing,
            npc.profession,
            npc.animTime,
            npc.scheduleState,
            isClose
          );
        },
      });
    }

    // Wildlife (all 28 species)
    for (const animal of wildlife) {
      if (animal.wx < minWx || animal.wx > maxWx || animal.wy < minWy || animal.wy > maxWy) continue;
      const ah = world.getLoadedHeightAt(animal.wx, animal.wy);
      const isAquatic =
        animal.kind === 'duck' ||
        animal.kind === 'frog' ||
        animal.kind === 'turtle' ||
        animal.kind === 'koi_fish';
      const effAh = isAquatic ? ah - 0.25 : ah;
      const sp = worldToScreen(animal.wx, animal.wy, camera, centerX, centerY, effAh);
      const frame = animal.state === 'wander' || animal.state === 'flee' ? Math.floor(animal.animTime * 6) % 2 : 0;
      const flipX = animal.facing === 'W' || animal.facing === 'NW' || animal.facing === 'SW';
      const isFlying =
        animal.kind === 'butterfly' ||
        animal.kind === 'songbird' ||
        animal.kind === 'firefly' ||
        animal.kind === 'honeybee' ||
        animal.kind === 'owl' ||
        animal.kind === 'parrot';
      const floatOff = isFlying ? Math.sin(this.anim.elapsed * 5 + animal.wx) * 5 * zoom : 0;
      const babyScale = animal.isBaby ? 0.68 : 1;

      if (animal.kind === 'firefly') {
        this.lights.push({
          screenX: sp.x,
          screenY: sp.y - 8 * zoom - floatOff,
          radiusPx: 44 * zoom,
          color: 'rgba(185, 255, 95, 0.22)',
          intensity: 0.78,
        });
      }

      this.renderables.push({
        depth: animal.wx + animal.wy,
        draw: (c) => {
          const sprite = this.atlas.getWildlifeSprite(animal.kind, frame);
          const w = (sprite.width / ATLAS_SCALE) * zoom * babyScale;
          const h = (sprite.height / ATLAS_SCALE) * zoom * babyScale;
          c.save();
          if (isAquatic && (animal.state === 'wander' || animal.state === 'flee')) {
            c.strokeStyle = 'rgba(215, 246, 255, 0.65)';
            c.lineWidth = 1;
            c.beginPath();
            c.ellipse(sp.x, sp.y + 3 * zoom, 8 * zoom, 3.2 * zoom, 0, 0, Math.PI * 2);
            c.stroke();
          }
          c.translate(Math.round(sp.x), Math.round(sp.y + 6 * zoom - floatOff));
          if (flipX) c.scale(-1, 1);
          c.drawImage(sprite, Math.round(-w * 0.5), Math.round(-h), Math.round(w), Math.round(h));
          if (animal.tamed) {
            if (flipX) c.scale(-1, 1);
            c.fillStyle = '#ff6e8c';
            c.fillRect(-2 * zoom, -h - 4 * zoom, 4 * zoom, 3 * zoom);
          }
          c.restore();
        },
      });
    }

    // Dropped Items
    for (const drop of droppedItems) {
      if (!drop.active) continue;
      if (drop.wx < minWx || drop.wx > maxWx || drop.wy < minWy || drop.wy > maxWy) continue;
      const dh = world.getLoadedHeightAt(drop.wx, drop.wy);
      const sp = worldToScreen(drop.wx, drop.wy, camera, centerX, centerY, dh);
      const bob = Math.sin(drop.age * 4.5) * 3 * zoom;
      this.renderables.push({
        depth: drop.wx + drop.wy,
        draw: (c) => {
          c.fillStyle = 'rgba(0,0,0,0.28)';
          c.beginPath();
          c.ellipse(sp.x, sp.y + 3 * zoom, 7 * zoom, 3.5 * zoom, 0, 0, Math.PI * 2);
          c.fill();
          const icon = this.atlas.getItemIcon(drop.itemId);
          const sz = 16 * zoom;
          c.drawImage(icon, Math.round(sp.x - sz * 0.5), Math.round(sp.y - sz - drop.wz * zoom + bob), Math.round(sz), Math.round(sz));
        },
      });
    }

    // Player
    if (showPlayer) {
      const hasTorch = player.equippedTool === 'torch' || player.equipment?.accessory?.itemId === 'explorer_lantern';
      this.lights.push({
        screenX: pScreen.x,
        screenY: pScreen.y - 10 * zoom,
        radiusPx: (hasTorch ? 205 : 108) * zoom,
        color: hasTorch ? 'rgba(255, 178, 78, 0.24)' : 'rgba(200, 225, 255, 0.08)',
        intensity: hasTorch ? 0.96 : 0.72,
      });

      const jumpHeightAboveGround = Math.max(0, (player.wz ?? 1) - (player.groundZ ?? 1));
      this.renderables.push({
        depth: playerDepth,
        draw: (c) => {
          this.atlas.drawPlayer(
            c,
            pScreen.x,
            pScreen.y,
            zoom,
            player.facing,
            player.animState,
            player.animTime,
            player.equippedTool,
            { x: sunShiftX, y: 2 },
            player.appearance,
            player.equipment,
            player.inWater,
            player.ridingRaft,
            jumpHeightAboveGround,
            player.landSquashTimer ?? 0
          );
        },
      });
    }

    // LAYER 3: Depth-sort & draw all upright sprites
    this.renderables.sort((a, b) => a.depth - b.depth);
    for (let i = 0; i < this.renderables.length; i++) {
      this.renderables[i].draw(ctx);
    }

    // Draw player silhouette rim above occluding trees/houses
    if (showPlayer && playerOccluded) {
      this.atlas.drawPlayerSilhouette(ctx, pScreen.x, pScreen.y, zoom, player.animState, player.animTime);
    }

    // LAYER 4: World Particles
    for (const p of particles) {
      if (!p.active) continue;
      const ph = world.getLoadedHeightAt(p.wx, p.wy);
      const sp = worldToScreen(p.wx, p.wy, camera, centerX, centerY, ph);
      const sz = p.size * zoom;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(sp.x - sz * 0.5), Math.round(sp.y - p.wz * zoom - sz * 0.5), Math.max(1, Math.round(sz)), Math.max(1, Math.round(sz)));
    }
    ctx.globalAlpha = 1;

    // LAYER 5: Target Selection Indicator
    if (showPlayer && player.interactionTarget && player.interactionTarget.kind !== 'none' && !buildPreview?.active) {
      this.drawTargetIndicator(ctx, player, world, camera, centerX, centerY, zoom);
    }

    // LAYER 6 & 7: Warm Sunbeams, Sky Details, Aurora, Dynamic Lighting & Weather
    this.atmosphere.renderSunbeams(ctx, this.width, this.height, worldTime, weather, this.anim.elapsed);
    this.atmosphere.renderSkyDetails(
      ctx,
      this.width,
      this.height,
      worldTime,
      this.anim.elapsed,
      player.currentBiome,
      this.currentSeason
    );
    const ambient = this.atmosphere.getAmbientOverlay(worldTime, weather, this.currentSeason);
    this.lighting.renderLighting(
      ctx,
      this.width,
      this.height,
      this.profile.lightingScale,
      ambient,
      this.lights
    );
    this.atmosphere.renderWeather(
      ctx,
      this.width,
      this.height,
      weather,
      this.anim.elapsed,
      this.profile.weatherDensity,
      this.currentSeason
    );

    if (showPlayer) {
      this.drawSurvivalEdgeWarnings(ctx, player);
    }
  }

  private drawWaterfallCascade(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    zoom: number,
    elapsed: number
  ): void {
    const flow = (elapsed * 22) % 10;
    ctx.fillStyle = PALETTE.waterfallStream;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(14 * zoom), Math.round(14 * zoom));
    ctx.fillStyle = PALETTE.waterfallFoam;
    ctx.fillRect(Math.round(x + 2 * zoom), Math.round(y + (flow * 0.6) * zoom), Math.round(3 * zoom), Math.round(4 * zoom));
    ctx.fillRect(Math.round(x + 8 * zoom), Math.round(y + ((flow + 5) % 9) * zoom), Math.round(3 * zoom), Math.round(4 * zoom));
    ctx.beginPath();
    ctx.ellipse(x + 7 * zoom, y + 14 * zoom, 9 * zoom, 3.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  renderInterior(
    interior: ActiveInteriorState,
    tent: WorldStructure | undefined,
    player: PlayerState,
    cameraZoom: number,
    fadeAlpha: number
  ): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const zoom = Math.max(1.25, cameraZoom);
    const centerX = this.width * 0.5;
    const centerY = this.height * 0.5;

    const interiorCam: CameraState = {
      x: INTERIOR_ROOM_SIZE * 0.5,
      y: INTERIOR_ROOM_SIZE * 0.5,
      zoom,
      minZoom: 1,
      maxZoom: 2,
      targetX: INTERIOR_ROOM_SIZE * 0.5,
      targetY: INTERIOR_ROOM_SIZE * 0.5,
      shakeIntensity: 0,
      shakeTimer: 0,
    };

    ctx.fillStyle = '#121518';
    ctx.fillRect(0, 0, this.width, this.height);

    for (let iy = 0; iy < INTERIOR_ROOM_SIZE; iy++) {
      for (let ix = 0; ix < INTERIOR_ROOM_SIZE; ix++) {
        const sp = worldToScreen(ix, iy, interiorCam, centerX, centerY, 0);
        const floorSprite = this.atlas.getTileSprite(TileId.WOOD_FLOOR_INTERIOR, (ix + iy) % 4, 0);
        ctx.drawImage(
          floorSprite,
          Math.round(sp.x - HALF_W * zoom),
          Math.round(sp.y),
          Math.round(TILE_W * zoom),
          Math.round((TILE_H + 10) * zoom)
        );

        if (ix === 0 || iy === 0) {
          ctx.fillStyle = PALETTE.tentCanvasDark;
          ctx.fillRect(Math.round(sp.x - HALF_W * zoom * 0.7), Math.round(sp.y - 42 * zoom), Math.round(TILE_W * zoom * 0.7), Math.round(44 * zoom));
          ctx.fillStyle = PALETTE.tentCanvas;
          ctx.fillRect(Math.round(sp.x - HALF_W * zoom * 0.7), Math.round(sp.y - 42 * zoom), Math.round(TILE_W * zoom * 0.7), Math.round(6 * zoom));
        }
      }
    }

    const lanternOn = tent?.tentInterior?.lanternOn ?? true;
    const objs: Renderable[] = [];

    for (const obj of TENT_INTERIOR_OBJECTS) {
      const sp = worldToScreen(obj.ix, obj.iy, interiorCam, centerX, centerY, 0);
      objs.push({
        depth: obj.ix + obj.iy,
        draw: (c) => {
          c.save();
          c.translate(Math.round(sp.x), Math.round(sp.y));
          c.scale(zoom, zoom);
          if (obj.id === 'bed') {
            c.fillStyle = '#593923';
            c.fillRect(-16, -12, 32, 18);
            c.fillStyle = '#3d7a5d';
            c.fillRect(-14, -10, 22, 14);
            c.fillStyle = '#f5eedc';
            c.fillRect(6, -10, 8, 14);
          } else if (obj.id === 'table') {
            c.fillStyle = PALETTE.woodBridgeDark;
            c.fillRect(-12, -10, 24, 14);
            c.fillStyle = PALETTE.woodBridgeLight;
            c.fillRect(-12, -14, 24, 8);
            c.fillStyle = '#ebd494';
            c.fillRect(-6, -13, 10, 5);
          } else if (obj.id === 'chest') {
            const chestSprite = this.atlas.getStructureSprite('chest', true);
            c.drawImage(chestSprite, -18, -30, chestSprite.width / ATLAS_SCALE, chestSprite.height / ATLAS_SCALE);
          } else if (obj.id === 'lantern') {
            const lanSprite = this.atlas.getStructureSprite('lantern', lanternOn);
            c.drawImage(lanSprite, -16, -40, lanSprite.width / ATLAS_SCALE, lanSprite.height / ATLAS_SCALE);
          } else if (obj.id === 'exit') {
            c.fillStyle = PALETTE.tentTrim;
            c.fillRect(-14, -6, 28, 12);
            c.fillStyle = '#f2d98d';
            c.fillRect(-10, -3, 20, 6);
          }
          c.restore();
        },
      });
    }

    const pSp = worldToScreen(interior.playerIx, interior.playerIy, interiorCam, centerX, centerY, 0);
    objs.push({
      depth: interior.playerIx + interior.playerIy,
      draw: (c) => {
        this.atlas.drawPlayer(
          c,
          pSp.x,
          pSp.y,
          zoom,
          interior.facing,
          player.animState,
          player.animTime,
          player.equippedTool,
          { x: 0, y: 2 },
          player.appearance,
          player.equipment,
          false,
          false
        );
      },
    });

    objs.sort((a, b) => a.depth - b.depth);
    for (const o of objs) o.draw(ctx);

    const lanternObj = TENT_INTERIOR_OBJECTS.find((o) => o.id === 'lantern')!;
    const lanSp = worldToScreen(lanternObj.ix, lanternObj.iy, interiorCam, centerX, centerY, 0);
    this.lighting.renderLighting(
      ctx,
      this.width,
      this.height,
      this.profile.lightingScale,
      { r: 16, g: 14, b: 22, darkness: lanternOn ? 0.24 : 0.62 },
      [
        {
          screenX: lanSp.x,
          screenY: lanSp.y - 22 * zoom,
          radiusPx: (lanternOn ? 280 : 100) * zoom,
          color: lanternOn ? 'rgba(255, 185, 90, 0.24)' : 'rgba(180, 200, 240, 0.08)',
          intensity: lanternOn ? 0.98 : 0.55,
        },
      ]
    );

    if (player.interactionTarget && player.interactionTarget.kind !== 'none') {
      const t = player.interactionTarget;
      const tSp = worldToScreen(t.wx, t.wy, interiorCam, centerX, centerY, 0);
      const pulse = 0.65 + Math.sin(this.anim.elapsed * 6) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tSp.x, tSp.y, 18 * zoom, 9 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(t.label).width + 14;
      ctx.fillStyle = 'rgba(15, 22, 20, 0.8)';
      ctx.fillRect(tSp.x - tw * 0.5, tSp.y - 44 * zoom, tw, 20);
      ctx.fillStyle = '#f5ecd7';
      ctx.fillText(t.label, tSp.x, tSp.y - 30 * zoom);
      ctx.restore();
    }

    if (fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(10, 12, 18, ${fadeAlpha})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    this.drawSurvivalEdgeWarnings(ctx, player);
  }

  private drawFootprints(
    ctx: CanvasRenderingContext2D,
    footprints: readonly Footprint[],
    world: WorldManager,
    camera: CameraState,
    centerX: number,
    centerY: number,
    zoom: number
  ): void {
    ctx.save();
    for (const fp of footprints) {
      if (!fp.active) continue;
      const fh = world.getLoadedHeightAt(fp.wx, fp.wy);
      const sp = worldToScreen(fp.wx, fp.wy, camera, centerX, centerY, fh);
      if (sp.x < -20 || sp.x > this.width + 20 || sp.y < -20 || sp.y > this.height + 20) continue;
      ctx.globalAlpha = fp.alpha;
      ctx.fillStyle =
        fp.surface === 'snow'
          ? 'rgba(115, 148, 170, 0.8)'
          : fp.surface === 'sand'
            ? 'rgba(148, 108, 52, 0.75)'
            : 'rgba(54, 38, 22, 0.72)';
      ctx.fillRect(Math.round(sp.x - 2 * zoom), Math.round(sp.y - 1 * zoom), Math.max(2, Math.round(4 * zoom)), Math.max(2, Math.round(2.5 * zoom)));
    }
    ctx.restore();
  }

  private drawTargetIndicator(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    world: WorldManager,
    camera: CameraState,
    centerX: number,
    centerY: number,
    zoom: number
  ): void {
    const target = player.interactionTarget!;
    const th = world.getLoadedHeightAt(target.wx, target.wy);
    const sp = worldToScreen(target.wx, target.wy, camera, centerX, centerY, th);
    const pulse = 0.65 + Math.sin(this.anim.elapsed * 6) * 0.35;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 102, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + 2 * zoom, 15 * zoom, 7.5 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();

    let title = target.label;
    if (target.nodeUid) {
      const node = world.queryNodes(target.wx, target.wy, 1.0)[0];
      if (node) title = NODE_SPECS[node.kind].name;
    } else if (target.wildlifeUid) {
      title = this.findWildlifeName(target.label);
    } else if (target.villagerUid) {
      title = 'Villager';
    } else if (target.kind === 'tent') {
      title = 'Explorer Tent';
    } else if (target.kind === 'campfire') {
      title = 'Campfire';
    } else if (target.kind === 'fish') {
      title = 'Fish Here';
    }

    if (title) {
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 22, 20, 0.78)';
      const tw = ctx.measureText(title).width + 12;
      ctx.fillRect(sp.x - tw * 0.5, sp.y - 42 * zoom, tw, 18);
      ctx.fillStyle = '#f5ecd7';
      ctx.fillText(title, sp.x, sp.y - 29 * zoom);
    }
    ctx.restore();
  }

  private findWildlifeName(verb: string): string {
    for (const spec of Object.values(WILDLIFE_SPECS)) {
      if ((spec.interactLabel ?? 'Interact') === verb) return `${spec.name}`;
    }
    return verb;
  }

  private drawSurvivalEdgeWarnings(ctx: CanvasRenderingContext2D, player: PlayerState): void {
    const sleepStage = getSleepDeprivationStage(player.stats.sleep);
    if (player.stats.health < 25) {
      const pulse = 0.16 + Math.sin(this.anim.elapsed * 5) * 0.08;
      ctx.fillStyle = `rgba(185, 32, 32, ${pulse})`;
      ctx.fillRect(0, 0, this.width, 8);
      ctx.fillRect(0, this.height - 8, this.width, 8);
    } else if (player.stats.warmth < 20) {
      ctx.fillStyle = 'rgba(110, 195, 245, 0.14)';
      ctx.fillRect(0, 0, this.width, 6);
      ctx.fillRect(0, this.height - 6, this.width, 6);
    } else if (sleepStage >= 2) {
      ctx.fillStyle = sleepStage === 3 ? 'rgba(12, 16, 28, 0.28)' : 'rgba(12, 16, 28, 0.14)';
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawDiamondTint(
    ctx: CanvasRenderingContext2D,
    topX: number,
    topY: number,
    zoom: number,
    fill: string
  ): void {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(topX + HALF_W * zoom, topY + HALF_H * zoom);
    ctx.lineTo(topX, topY + TILE_H * zoom);
    ctx.lineTo(topX - HALF_W * zoom, topY + HALF_H * zoom);
    ctx.closePath();
    ctx.fill();
  }

  private drawDiamondOutline(
    ctx: CanvasRenderingContext2D,
    topX: number,
    topY: number,
    zoom: number,
    fill: string,
    stroke: string
  ): void {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(topX + HALF_W * zoom, topY + HALF_H * zoom);
    ctx.lineTo(topX, topY + TILE_H * zoom);
    ctx.lineTo(topX - HALF_W * zoom, topY + HALF_H * zoom);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
