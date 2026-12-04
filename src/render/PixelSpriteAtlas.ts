import { ATLAS_SCALE, ELEVATION_PX, HALF_H, HALF_W, TILE_H, TILE_W } from '../config/constants';
import {
  CharacterAppearance,
  CropKind,
  EquipmentState,
  FacingDirection,
  ItemId,
  LandmarkKind,
  NodeKind,
  PlayerAnimState,
  SeasonKind,
  StructureKind,
  TileId,
  ToolKind,
  VillagerProfession,
  VillagerScheduleState,
  WildlifeKind,
} from '../core/Types';
import { PALETTE } from './PixelArtPalette';

export type SpriteCanvas = HTMLCanvasElement;

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  skinTone: '#f0c29e',
  eyeColor: '#232833',
  eyeStyle: 'bright',
  hairStyle: 0,
  hairColor: '#4a3122',
  facialStyle: 'blush',
  outfitColor: '#3d7a5d',
  accentColor: '#e8c456',
  presetName: 'Frontier Explorer',
};

function makeCanvas(w: number, h: number, scale = ATLAS_SCALE): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return { canvas, ctx };
}

/** Draws a rectangle snapped cleanly onto the 0.5-logical-unit (1px @ 2x atlas) grid */
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x * 2) * 0.5, Math.round(y * 2) * 0.5, Math.max(0.5, Math.round(w * 2) * 0.5), Math.max(0.5, Math.round(h * 2) * 0.5));
}

function fillOval(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string, step = 0.5): void {
  ctx.fillStyle = color;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy += step) {
    for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx += step) {
      const n = (dx * dx) / Math.max(0.5, rx * rx) + (dy * dy) / Math.max(0.5, ry * ry);
      if (n <= 1) {
        ctx.fillRect(Math.round((cx + dx) * 2) * 0.5, Math.round((cy + dy) * 2) * 0.5, step, step);
      }
    }
  }
}

function drawScallopedCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  outline: string,
  shadow: string,
  mid: string,
  light: string,
  highlight?: string
): void {
  fillOval(ctx, cx, cy + 0.8, rx + 1.2, ry + 1.0, outline, 0.5);
  fillOval(ctx, cx, cy, rx, ry, shadow, 0.5);
  fillOval(ctx, cx - rx * 0.08, cy - ry * 0.14, rx * 0.88, ry * 0.84, mid, 0.5);
  fillOval(ctx, cx - rx * 0.2, cy - ry * 0.28, rx * 0.56, ry * 0.5, light, 0.5);
  if (highlight) {
    fillOval(ctx, cx - rx * 0.26, cy - ry * 0.36, Math.max(1.5, rx * 0.28), Math.max(1.5, ry * 0.22), highlight, 0.5);
  }
}

function drawFlaredTrunk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  trunkW: number,
  trunkH: number,
  dark: string,
  mid: string,
  light: string,
  damageStage: number
): void {
  const hw = Math.max(3, Math.floor(trunkW * 0.5));
  px(ctx, cx - hw - 1, groundY - trunkH, hw * 2 + 2, trunkH - 2, PALETTE.outlineDark);
  px(ctx, cx - hw - 5.5, groundY - 6, hw * 2 + 11, 6, PALETTE.outlineDark);
  px(ctx, cx - hw - 4.5, groundY - 5, 4.5, 5, dark);
  px(ctx, cx + hw, groundY - 5, 4.5, 5, dark);
  px(ctx, cx - hw - 1, groundY - 3, hw * 2 + 2, 4, mid);

  px(ctx, cx - hw, groundY - trunkH, hw * 2, trunkH - 2, dark);
  px(ctx, cx - hw + 1, groundY - trunkH, Math.max(2, hw * 1.15), trunkH - 2, mid);
  px(ctx, cx - hw + 1.5, groundY - trunkH + 2, Math.max(1, hw * 0.65), trunkH - 4.5, light);

  px(ctx, cx - 1, groundY - trunkH * 0.62, 1.5, 3, dark);
  px(ctx, cx + 1, groundY - trunkH * 0.36, 1.5, 2.5, dark);

  if (damageStage >= 1) px(ctx, cx - hw, groundY - 12, hw + 1, 3, '#e3be8a');
  if (damageStage >= 2) px(ctx, cx - 1, groundY - 16, hw + 2, 4, '#f0d4a8');
  if (damageStage >= 3) px(ctx, cx - hw + 1, groundY - 13, hw * 2 - 2, 4, '#1b1410');
}

function isoDiamond(
  ctx: CanvasRenderingContext2D,
  topColor: string,
  leftSide: string,
  rightSide: string,
  outlineColor: string,
  depth = 8
): void {
  if (depth > 0) {
    ctx.fillStyle = leftSide;
    ctx.beginPath();
    ctx.moveTo(0, HALF_H);
    ctx.lineTo(HALF_W, TILE_H);
    ctx.lineTo(HALF_W, TILE_H + depth);
    ctx.lineTo(0, HALF_H + depth);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rightSide;
    ctx.beginPath();
    ctx.moveTo(HALF_W, TILE_H);
    ctx.lineTo(TILE_W, HALF_H);
    ctx.lineTo(TILE_W, HALF_H + depth);
    ctx.lineTo(HALF_W, TILE_H + depth);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(HALF_W, 0);
  ctx.lineTo(TILE_W, HALF_H);
  ctx.lineTo(HALF_W, TILE_H);
  ctx.lineTo(0, HALF_H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(HALF_W, 0.4);
  ctx.lineTo(TILE_W - 0.4, HALF_H);
  ctx.lineTo(HALF_W, TILE_H - 0.4);
  ctx.lineTo(0.4, HALF_H);
  ctx.closePath();
  ctx.stroke();
}

function isInsideIsoDiamond(x: number, y: number): boolean {
  const dx = Math.abs(x - HALF_W) / HALF_W;
  const dy = Math.abs(y - HALF_H) / HALF_H;
  return dx + dy <= 0.99;
}

export class PixelSpriteAtlas {
  private tileCache = new Map<string, SpriteCanvas>();
  private shoreMaskCache = new Map<string, SpriteCanvas>();
  private nodeCache = new Map<string, SpriteCanvas>();
  private structureCache = new Map<string, SpriteCanvas>();
  private landmarkCache = new Map<string, SpriteCanvas>();
  private itemIconCache = new Map<ItemId, SpriteCanvas>();
  private itemIconDataUrls = new Map<ItemId, string>();
  private wildlifeCache = new Map<string, SpriteCanvas>();
  private currentSeason: SeasonKind = 'SPRING';

  constructor() {
    this.buildTerrainTiles();
    this.buildShorelineMasks();
    this.buildNodeSprites();
    this.buildStructureSprites();
    this.buildLandmarkSprites();
    this.buildItemIcons();
    this.buildWildlifeSprites();
  }

  setSeason(season: SeasonKind): void {
    if (this.currentSeason === season) return;
    this.currentSeason = season;
    this.nodeCache.clear();
    this.buildNodeSprites();
  }

  getTileSprite(tile: TileId, variant: number, waterFrame = 0): SpriteCanvas {
    if (tile === TileId.DEEP_WATER || tile === TileId.SHALLOW_WATER || tile === TileId.LAVA_CRUST) {
      const key = `${tile}_${waterFrame % 4}`;
      return this.tileCache.get(key) ?? this.tileCache.get(`${tile}_0`)!;
    }
    const key = `${tile}_${variant % 4}`;
    return this.tileCache.get(key) ?? this.tileCache.get(`${TileId.GRASS}_0`)!;
  }

  getShorelineMaskSprite(mask: number, kind: 'sand' | 'snow' | 'foam'): SpriteCanvas | undefined {
    return this.shoreMaskCache.get(`${kind}_${mask}`);
  }

  /**
   * Stratified cliff walls facing camera (South-West & South-East) with hanging vines,
   * mossy ashlar brickwork, dark ink overhangs, and recessed cave alcoves (decor & 16).
   */
  drawCliffSides(
    ctx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    tile: TileId,
    heightDiffS: number,
    heightDiffE: number,
    decor = 0
  ): void {
    const isStone =
      tile === TileId.COBBLESTONE ||
      tile === TileId.STONE_STAIRS ||
      tile === TileId.SANDSTONE ||
      tile === TileId.ICE ||
      tile === TileId.CRACKED_SLATE ||
      tile === TileId.COURTYARD_PAVER;
    const isBasalt = tile === TileId.BASALT_ASH || tile === TileId.LAVA_CRUST;
    const isSand = tile === TileId.DESERT_SAND || tile === TileId.SAND_SHORE;
    const isSnow = tile === TileId.SNOW;

    const topStrata = isBasalt
      ? PALETTE.basaltBase
      : isStone
        ? PALETTE.cliffStoneTop
        : isSand
          ? PALETTE.desertSideLeft
          : isSnow
            ? PALETTE.snowSideLeft
            : PALETTE.cliffEarthTop;
    const midStrata = isBasalt
      ? PALETTE.basaltDark
      : isStone
        ? PALETTE.cliffStoneMid
        : isSand
          ? PALETTE.desertSideRight
          : isSnow
            ? PALETTE.snowSideRight
            : PALETTE.cliffEarthMid;
    const darkStrata = isBasalt
      ? PALETTE.basaltSideRight
      : isStone
        ? PALETTE.cliffStoneDark
        : isSand
          ? '#735122'
          : isSnow
            ? '#536d7d'
            : PALETTE.cliffEarthDark;

    const hasOverhangTurf =
      tile === TileId.GRASS ||
      tile === TileId.FLOWER_MEADOW ||
      tile === TileId.JUNGLE_GRASS ||
      tile === TileId.SAVANNA_GRASS ||
      tile === TileId.OVERGROWN_TURF ||
      tile === TileId.MINI_POND_GRASS;

    const lipColor =
      tile === TileId.JUNGLE_GRASS
        ? PALETTE.jungleGrassDark
        : tile === TileId.SAVANNA_GRASS
          ? PALETTE.savannaGrassDark
          : tile === TileId.OVERGROWN_TURF
            ? PALETTE.overgrownDark
            : PALETTE.grassDark;

    if (heightDiffS > 0) {
      const dropPx = Math.round(heightDiffS * ELEVATION_PX + 2);
      ctx.fillStyle = topStrata;
      ctx.beginPath();
      ctx.moveTo(dx, dy + HALF_H);
      ctx.lineTo(dx + HALF_W, dy + TILE_H);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx);
      ctx.lineTo(dx, dy + HALF_H + dropPx);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = midStrata;
      ctx.beginPath();
      ctx.moveTo(dx, dy + HALF_H + dropPx * 0.34);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx * 0.34);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx * 0.72);
      ctx.lineTo(dx, dy + HALF_H + dropPx * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkStrata;
      ctx.beginPath();
      ctx.moveTo(dx, dy + HALF_H + dropPx * 0.72);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx * 0.72);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx);
      ctx.lineTo(dx, dy + HALF_H + dropPx);
      ctx.closePath();
      ctx.fill();

      // Pixel strata texture & mortar lines (2x subpixel crispness)
      for (let i = 0; i < 4; i++) {
        const sx = dx + 5 + i * 6.5;
        const sy = dy + HALF_H + 3 + i * 3.2;
        px(ctx, sx, sy + 2, 3, 1.5, darkStrata);
        px(ctx, sx + 1, sy + 5.5, 2.5, 1.5, PALETTE.cliffEarthShadow);
        if (isStone) {
          px(ctx, sx, sy, 5, 0.5, PALETTE.ashlarDeep);
        }
      }

      // Overhanging turf edge drips & dark ink rim
      if (hasOverhangTurf) {
        for (let i = 0; i < 8; i++) {
          const sx = dx + i * 4;
          const sy = dy + HALF_H + i * 2;
          px(ctx, sx, sy, 4, (i % 3 === 0 ? 3.5 : 2), lipColor);
          px(ctx, sx + 1, sy + 2, 1.5, 1, PALETTE.outlineDark);
        }
      } else {
        ctx.strokeStyle = PALETTE.outlineDark;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx + 0.5, dy + HALF_H + 0.5);
        ctx.lineTo(dx + HALF_W, dy + TILE_H + 0.5);
        ctx.stroke();
      }

      // Cave alcove carved into steep South cliff when flagged
      if ((decor & 16) !== 0 && heightDiffS >= 1.5) {
        px(ctx, dx + 11, dy + HALF_H + 7, 10, 9, '#121514');
        px(ctx, dx + 13, dy + HALF_H + 5, 6, 3, '#121514');
        px(ctx, dx + 10, dy + HALF_H + 6, 12, 1.5, PALETTE.cliffEarthShadow);
      } else if ((decor & 8) !== 0 && isStone) {
        // Hanging moss vines along stone wall
        px(ctx, dx + 10, dy + HALF_H + 4, 1.5, 6, PALETTE.oakLeaves2);
        px(ctx, dx + 12, dy + HALF_H + 6, 1.5, 5, PALETTE.oakLeaves3);
      }
    }

    if (heightDiffE > 0) {
      const dropPx = Math.round(heightDiffE * ELEVATION_PX + 2);
      ctx.fillStyle = midStrata;
      ctx.beginPath();
      ctx.moveTo(dx + HALF_W, dy + TILE_H);
      ctx.lineTo(dx + TILE_W, dy + HALF_H);
      ctx.lineTo(dx + TILE_W, dy + HALF_H + dropPx);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkStrata;
      ctx.beginPath();
      ctx.moveTo(dx + HALF_W, dy + TILE_H + dropPx * 0.45);
      ctx.lineTo(dx + TILE_W, dy + HALF_H + dropPx * 0.45);
      ctx.lineTo(dx + TILE_W, dy + HALF_H + dropPx);
      ctx.lineTo(dx + HALF_W, dy + TILE_H + dropPx);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 4; i++) {
        const sx = dx + HALF_W + 4 + i * 6.5;
        const sy = dy + TILE_H - i * 3.2;
        px(ctx, sx, sy + 2.5, 3, 1.5, PALETTE.cliffEarthShadow);
      }

      if (hasOverhangTurf) {
        for (let i = 0; i < 8; i++) {
          const sx = dx + HALF_W + i * 4;
          const sy = dy + TILE_H - i * 2;
          px(ctx, sx, sy - 1, 4, (i % 2 === 0 ? 3 : 2), lipColor);
        }
      }

      if ((decor & 16) !== 0 && heightDiffE >= 1.5) {
        px(ctx, dx + HALF_W + 10, dy + TILE_H - 1, 10, 9, '#121514');
        px(ctx, dx + HALF_W + 12, dy + TILE_H - 3, 6, 3, '#121514');
      }
    }
  }

  drawWaterBasinRim(
    ctx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    dropN: number,
    dropW: number
  ): void {
    if (dropN > 0) {
      const h = Math.min(20, Math.round(dropN * ELEVATION_PX));
      ctx.fillStyle = PALETTE.cliffWetEarth;
      ctx.beginPath();
      ctx.moveTo(dx + HALF_W, dy - h);
      ctx.lineTo(dx + TILE_W, dy + HALF_H - h);
      ctx.lineTo(dx + TILE_W, dy + HALF_H);
      ctx.lineTo(dx + HALF_W, dy);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 7; i++) {
        px(ctx, dx + HALF_W + i * 4, dy + i * 2, 3, 1.5, PALETTE.waterFoam);
      }
    }

    if (dropW > 0) {
      const h = Math.min(20, Math.round(dropW * ELEVATION_PX));
      ctx.fillStyle = PALETTE.cliffWetStone;
      ctx.beginPath();
      ctx.moveTo(dx, dy + HALF_H - h);
      ctx.lineTo(dx + HALF_W, dy - h);
      ctx.lineTo(dx + HALF_W, dy);
      ctx.lineTo(dx, dy + HALF_H);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 7; i++) {
        px(ctx, dx + i * 4, dy + HALF_H - i * 2, 3, 1.5, PALETTE.waterFoam);
      }
    }
  }

  drawRampOverlay(
    ctx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    tile: TileId,
    rampMask: number
  ): void {
    if (rampMask === 0) return;
    const isStoneStair =
      tile === TileId.STONE_STAIRS ||
      tile === TileId.COBBLESTONE ||
      tile === TileId.COURTYARD_PAVER ||
      tile === TileId.CRACKED_SLATE;
    const stepTop = isStoneStair ? PALETTE.ashlarLight : '#86cf57';
    const stepMid = isStoneStair ? PALETTE.ashlarMid : PALETTE.grassBase;
    const riser = isStoneStair ? PALETTE.ashlarDark : PALETTE.grassDark;

    // Wide cracked stone staircase with cheek curbs & mossy joints (ref #8/#10)
    for (let s = 0; s < 4; s++) {
      const yOff = 8 + s * 4;
      const xOff = rampMask & 2 ? 20 + s * 2.5 : rampMask & 4 ? 22 - s * 2.5 : 21;
      px(ctx, dx + xOff - 1.5, dy + yOff - 1, 2, 4, PALETTE.ashlarDark);
      px(ctx, dx + xOff + 20, dy + yOff - 1, 2, 4, PALETTE.ashlarDark);
      px(ctx, dx + xOff, dy + yOff, 20, 2, stepTop);
      px(ctx, dx + xOff + 2, dy + yOff + 1, 14, 1, stepMid);
      px(ctx, dx + xOff, dy + yOff + 2, 20, 1.5, riser);
      if (isStoneStair && s % 2 === 1) {
        px(ctx, dx + xOff + 4 + s * 2, dy + yOff + 1, 3, 1, PALETTE.oakLeaves2);
      }
    }
  }

  drawGroundDecor(
    ctx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    tile: TileId,
    decorCode: number
  ): void {
    const code = decorCode & 7;
    if (code === 0) return;
    if (tile === TileId.GRASS || tile === TileId.FLOWER_MEADOW || tile === TileId.OVERGROWN_TURF) {
      if (code === 1) {
        // 4-petal crisp clover blossom (ref #11)
        px(ctx, dx + 27, dy + 12, 1.5, 1.5, '#ffffff');
        px(ctx, dx + 29, dy + 12, 1.5, 1.5, '#ffffff');
        px(ctx, dx + 27, dy + 14, 1.5, 1.5, '#ffffff');
        px(ctx, dx + 29, dy + 14, 1.5, 1.5, '#ffffff');
        px(ctx, dx + 28, dy + 13, 1.5, 1.5, '#ffe066');
        px(ctx, dx + 36, dy + 17, 1.5, 1.5, '#ff9ec2');
      } else if (code === 2) {
        px(ctx, dx + 22, dy + 13, 1.5, 3, PALETTE.overgrownLight);
        px(ctx, dx + 24, dy + 12, 1.5, 4, PALETTE.overgrownBase);
        px(ctx, dx + 36, dy + 15, 1.5, 3, PALETTE.overgrownLight);
        px(ctx, dx + 38, dy + 14, 1.5, 4, PALETTE.overgrownDark);
      } else if (code === 3) {
        px(ctx, dx + 29, dy + 13, 2, 2, '#ffe47a');
        px(ctx, dx + 24, dy + 18, 2, 2, '#ffffff');
        px(ctx, dx + 34, dy + 19, 1.5, 1.5, '#9ce0ff');
      } else if (this.currentSeason === 'AUTUMN') {
        px(ctx, dx + 25, dy + 14, 2, 1.5, PALETTE.autumn2);
        px(ctx, dx + 33, dy + 18, 2, 1.5, PALETTE.autumn1);
      } else {
        px(ctx, dx + 26, dy + 16, 2, 1.5, PALETTE.grassLight);
      }
    } else if (tile === TileId.JUNGLE_GRASS) {
      px(ctx, dx + 24, dy + 14, 3.5, 2, PALETTE.jungleLeaves3);
      if (code === 3) px(ctx, dx + 35, dy + 16, 2, 2, '#f5789b');
    } else if (tile === TileId.COURTYARD_PAVER || tile === TileId.CRACKED_SLATE) {
      px(ctx, dx + 28, dy + 14, 3, 1.5, PALETTE.oakLeaves2);
      px(ctx, dx + 35, dy + 18, 2, 1.5, PALETTE.oakLeaves1);
    } else if (tile === TileId.SHALLOW_WATER && code === 1) {
      // Notched green lily pad + blossom in shallow stream
      px(ctx, dx + 26, dy + 13, 6, 3.5, '#2d7a36');
      px(ctx, dx + 27, dy + 13.5, 4, 2.5, '#66d156');
      px(ctx, dx + 30, dy + 14, 1.5, 1.5, PALETTE.shallowWater);
    }
  }

  drawShorelineMask(
    ctx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    mask: number,
    kind: 'sand' | 'snow' | 'foam'
  ): void {
    const sprite = this.shoreMaskCache.get(`${kind}_${mask}`);
    if (sprite) {
      ctx.drawImage(sprite, dx, dy, TILE_W, TILE_H + 10);
    }
  }

  getNodeSprite(
    kind: NodeKind,
    harvestable: boolean,
    damageStage = 0,
    fruitReady = true,
    variant = 0
  ): SpriteCanvas {
    if (!harvestable) {
      return (
        this.nodeCache.get(`${kind}_depleted`) ??
        this.nodeCache.get('oak_tree_depleted')!
      );
    }
    const stage = Math.max(0, Math.min(3, damageStage));
    const fruitTag = fruitReady ? 'f1' : 'f0';
    const vTag = variant % 2;
    return (
      this.nodeCache.get(`${kind}_v${vTag}_s${stage}_${fruitTag}`) ??
      this.nodeCache.get(`${kind}_v0_s${stage}_${fruitTag}`) ??
      this.nodeCache.get(`${kind}_v0_s0_f1`) ??
      this.nodeCache.get(`${kind}_v0_s0_f0`) ??
      this.nodeCache.get('oak_tree_v0_s0_f0')!
    );
  }

  getStructureSprite(
    kind: StructureKind,
    active: boolean,
    fireFrame = 0,
    grown = true,
    cropKind: CropKind = 'berry'
  ): SpriteCanvas {
    if (kind === 'campfire') {
      return this.structureCache.get(active ? `campfire_on_${fireFrame % 4}` : 'campfire_off')!;
    }
    if (kind === 'furnace') {
      return this.structureCache.get(active ? `furnace_on_${fireFrame % 2}` : 'furnace_off')!;
    }
    if (kind === 'beacon') {
      return this.structureCache.get(active ? 'beacon_on' : 'beacon_off')!;
    }
    if (kind === 'farm') {
      return (
        this.structureCache.get(`farm_${cropKind}_${grown ? 'ripe' : 'growing'}`) ??
        this.structureCache.get(grown ? 'farm_berry_ripe' : 'farm_berry_growing')!
      );
    }
    if (kind === 'lantern' || kind === 'village_lamp') {
      return this.structureCache.get(active ? 'lantern_on' : 'lantern_off')!;
    }
    if (kind === 'stone_lantern') {
      return this.structureCache.get(active ? 'stone_lantern_on' : 'stone_lantern_off')!;
    }
    if (kind === 'village_house' || kind === 'cottage') {
      const base = kind === 'cottage' ? 'cottage' : 'village_house';
      return this.structureCache.get(active ? `${base}_on` : `${base}_off`)!;
    }
    return this.structureCache.get(kind) ?? this.structureCache.get('shelter')!;
  }

  getLandmarkSprite(kind: LandmarkKind, looted: boolean): SpriteCanvas {
    return this.landmarkCache.get(`${kind}_${looted ? 'looted' : 'fresh'}`)!;
  }

  getItemIcon(itemId: ItemId): SpriteCanvas {
    return this.itemIconCache.get(itemId) ?? this.itemIconCache.get('stone')!;
  }

  getItemIconDataUrl(itemId: ItemId): string {
    return this.itemIconDataUrls.get(itemId) ?? '';
  }

  getWildlifeSprite(kind: WildlifeKind, frame: number): SpriteCanvas {
    return this.wildlifeCache.get(`${kind}_${frame % 2}`) ?? this.wildlifeCache.get('chicken_0')!;
  }

  drawPlayer(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    zoom: number,
    facing: FacingDirection,
    animState: PlayerAnimState,
    animTime: number,
    equippedTool: ToolKind,
    shadowOffset = { x: 0, y: 2 },
    appearance: CharacterAppearance = DEFAULT_APPEARANCE,
    equipment?: EquipmentState,
    inWater = false,
    ridingRaft = false,
    jumpHeightAboveGround = 0,
    landSquashTimer = 0
  ): void {
    ctx.save();
    ctx.translate(Math.round(screenX), Math.round(screenY));
    ctx.scale(zoom, zoom);

    if (animState === 'death') {
      ctx.rotate(-Math.PI / 2);
      ctx.globalAlpha = 0.7;
    }

    const flipX = facing === 'W' || facing === 'NW' || facing === 'SW';
    if (flipX) ctx.scale(-1, 1);

    // Squash & stretch for jump / landing impact
    if (landSquashTimer > 0) {
      const sq = landSquashTimer / 0.11;
      ctx.scale(1 + sq * 0.18, 1 - sq * 0.14);
    } else if (animState === 'jump') {
      ctx.scale(0.94, 1.07);
    }

    const bob =
      animState === 'jump'
        ? -2.2
        : animState === 'walk'
          ? Math.abs(Math.sin(animTime * 11)) * -2
          : animState === 'sprint'
            ? Math.abs(Math.sin(animTime * 16)) * -3
            : animState === 'swim'
              ? Math.sin(animTime * 5.5) * 1.1
              : Math.sin(animTime * 2.5) * 0.5;

    const swing =
      animState === 'chop' || animState === 'mine' || animState === 'gather' || animState === 'fish'
        ? Math.sin(animTime * 22) * 0.85
        : animState === 'jump'
          ? -0.65
          : 0;

    // Ground directional shadow (shrinks & drops below player while airborne!)
    if (ridingRaft) {
      px(ctx, -11, -3, 22, 6, PALETTE.woodBridgeDark);
      px(ctx, -10, -4, 20, 4, PALETTE.woodBridgeLight);
      px(ctx, -8, -3, 16, 1, PALETTE.woodBridge);
      ctx.strokeStyle = 'rgba(220, 248, 255, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!inWater) {
      const airScale = Math.max(0.45, 1 - jumpHeightAboveGround * 0.4);
      const shadowYOffset = shadowOffset.y + jumpHeightAboveGround * ELEVATION_PX;
      ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * airScale})`;
      ctx.beginPath();
      ctx.ellipse(flipX ? -shadowOffset.x : shadowOffset.x, shadowYOffset, 7.5 * airScale, 3.5 * airScale, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ripple = 9 + Math.sin(animTime * 5) * 1.5;
      ctx.strokeStyle = 'rgba(215, 246, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -4, ripple, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const headItem = equipment?.head?.itemId;
    const torsoItem = equipment?.torso?.itemId;
    const legsItem = equipment?.legs?.itemId;
    const backItem = equipment?.back?.itemId;
    const accItem = equipment?.accessory?.itemId;

    const torsoDye = equipment?.torso?.tintHex;
    const headDye = equipment?.head?.tintHex;
    const legsDye = equipment?.legs?.tintHex;

    const submerged = inWater && !ridingRaft;

    if (!submerged) {
      const legStride =
        animState === 'jump'
          ? -2.5
          : animState === 'walk' || animState === 'sprint'
            ? Math.sin(animTime * (animState === 'sprint' ? 16 : 11)) * 2.2
            : 0;
      const bootColor =
        legsItem === 'swim_flippers'
          ? '#2ea8c9'
          : legsItem === 'snowshoes'
            ? '#d9b57e'
            : legsItem === 'leather_boots'
              ? '#6e3d1e'
              : PALETTE.boots;
      const pantColor =
        legsDye ??
        (legsItem === 'pleated_skirt'
          ? '#d65a78'
          : legsItem === 'cargo_pants'
            ? '#525f45'
            : '#3d4c5c');

      if (legsItem === 'pleated_skirt' || torsoItem === 'summer_dress') {
        px(ctx, -5, -7 + bob, 10, 4, legsItem === 'pleated_skirt' ? pantColor : torsoDye ?? '#f2859a');
        px(ctx, -3, -3 + (animState === 'jump' ? -2 : Math.max(0, legStride)), 2, 3, appearance.skinTone);
        px(ctx, 1, -3 + (animState === 'jump' ? -2 : Math.max(0, -legStride)), 2, 3, appearance.skinTone);
      } else {
        px(ctx, -3, -6 + bob, 2, 3, pantColor);
        px(ctx, 1, -6 + bob, 2, 3, pantColor);
        px(ctx, -4, -3 + (animState === 'jump' ? -2 : Math.max(0, legStride)), 3, 3, bootColor);
        px(ctx, 1, -3 + (animState === 'jump' ? -2 : Math.max(0, -legStride)), 3, 3, bootColor);
      }
    }

    if (backItem) {
      const packCol =
        backItem === 'crystal_pack'
          ? '#56c7e3'
          : backItem === 'expedition_pack'
            ? '#618248'
            : backItem === 'ranger_pack'
              ? '#75502f'
              : PALETTE.packLeather;
      px(ctx, -6, -15 + bob, 3, 8, packCol);
      px(ctx, -5, -14 + bob, 2, 3, '#d9c48c');
    } else if (torsoItem === 'royal_cloak') {
      px(ctx, -6, -15 + bob, 3, 10, '#78349c');
    }

    const shirtBase =
      torsoDye ??
      (torsoItem === 'summer_dress'
        ? '#f2859a'
        : torsoItem === 'wool_parka'
          ? '#6f9eb5'
          : torsoItem === 'rain_slicker'
            ? '#f0c435'
            : torsoItem === 'desert_robe'
              ? '#ebe0c0'
              : torsoItem === 'forest_overalls'
                ? '#4c75a6'
                : torsoItem === 'royal_cloak'
                  ? '#8a3eb0'
                  : torsoItem === 'jungle_vest'
                    ? '#527d41'
                    : appearance.outfitColor);
    const torsoTopY = submerged ? -12 + bob : -14 + bob;
    px(ctx, -5, torsoTopY, 10, submerged ? 7 : 8, PALETTE.outlineDark);
    px(ctx, -4, torsoTopY + 1, 8, submerged ? 6 : 6, shirtBase);
    px(ctx, -1, torsoTopY + 1, 2, 5, appearance.accentColor);
    if (torsoItem === 'wool_parka') {
      px(ctx, -4, torsoTopY + 1, 8, 2, '#f2f7fa');
    }

    if (accItem === 'warm_scarf') {
      px(ctx, -4, torsoTopY, 8, 2, '#d94848');
      px(ctx, 2, torsoTopY + 2, 2, 3, '#b83232');
    }

    const headY = torsoTopY - 8;
    px(ctx, -5, headY - 1, 10, 9, PALETTE.outlineDark);
    px(ctx, -4, headY, 8, 7, appearance.skinTone);

    const facingBack = facing === 'N' || facing === 'NE' || facing === 'NW';
    if (!facingBack) {
      const eyeH = appearance.eyeStyle === 'calm' ? 1 : 2;
      px(ctx, -2, headY + 3, 1, eyeH, appearance.eyeColor);
      px(ctx, 2, headY + 3, 1, eyeH, appearance.eyeColor);
      if (appearance.facialStyle === 'blush') {
        px(ctx, -3, headY + 4, 1, 1, '#f28c98');
        px(ctx, 3, headY + 4, 1, 1, '#f28c98');
      } else if (appearance.facialStyle === 'freckles') {
        px(ctx, -3, headY + 4, 1, 1, '#ba7a56');
        px(ctx, 3, headY + 4, 1, 1, '#ba7a56');
      } else if (appearance.facialStyle === 'beard') {
        px(ctx, -2, headY + 5, 5, 2, appearance.hairColor);
      } else if (appearance.facialStyle === 'glasses') {
        px(ctx, -3, headY + 2, 3, 2, 'rgba(155, 215, 245, 0.7)');
        px(ctx, 1, headY + 2, 3, 2, 'rgba(155, 215, 245, 0.7)');
      }
    }

    const hc = appearance.hairColor;
    const hs = ((appearance.hairStyle % 12) + 12) % 12;
    if (hs !== 11) {
      px(ctx, -4, headY - 1, 8, 3, hc);
      if (hs === 1 || hs === 4 || hs === 8) {
        px(ctx, -5, headY + 1, 2, 6, hc);
        px(ctx, 3, headY + 1, 2, 6, hc);
      } else if (hs === 2 || hs === 6) {
        px(ctx, -3, headY - 3, 2, 2, hc);
        px(ctx, 1, headY - 3, 2, 2, hc);
      } else if (hs === 3 || hs === 9) {
        px(ctx, -5, headY + 1, 2, 4, hc);
        px(ctx, 4, headY + 1, 2, 4, hc);
      } else if (hs === 5 || hs === 10) {
        px(ctx, -2, headY - 3, 4, 2, hc);
      } else {
        px(ctx, -4, headY + 1, 2, 2, hc);
        px(ctx, 3, headY + 1, 1, 2, hc);
      }
    }

    if (headItem === 'straw_hat') {
      const hCol = headDye ?? '#e6c260';
      px(ctx, -7, headY - 1, 14, 2, hCol);
      px(ctx, -4, headY - 3, 8, 2, hCol);
      px(ctx, -4, headY - 1, 8, 1, '#c94c4c');
    } else if (headItem === 'explorer_cap') {
      const hCol = headDye ?? PALETTE.cloakMid;
      px(ctx, -5, headY - 2, 10, 3, hCol);
      px(ctx, 1, headY, 5, 1, PALETTE.cloakDark);
    } else if (headItem === 'wool_beanie') {
      px(ctx, -4, headY - 2, 8, 3, headDye ?? '#d94c5c');
      px(ctx, -1, headY - 4, 2, 2, '#ffffff');
    } else if (headItem === 'flower_crown') {
      px(ctx, -4, headY - 1, 8, 2, '#4ba348');
      px(ctx, -3, headY - 1, 2, 2, '#ff85b3');
      px(ctx, 1, headY - 1, 2, 2, '#ffe066');
    } else if (headItem === 'miner_helmet') {
      px(ctx, -5, headY - 2, 10, 3, '#e8b638');
      px(ctx, 1, headY - 2, 3, 2, '#fff7a8');
    } else if (headItem === 'jungle_bandana') {
      px(ctx, -4, headY, 8, 2, headDye ?? '#d9483b');
    }

    if (animState === 'hurt') {
      ctx.fillStyle = 'rgba(255, 70, 70, 0.45)';
      ctx.fillRect(-6, headY - 2, 12, 22);
    }

    ctx.save();
    ctx.translate(5, torsoTopY + 3);
    ctx.rotate(swing);
    if (equippedTool === 'axe') {
      px(ctx, 0, -1, 1.5, 8, PALETTE.trunkLight);
      px(ctx, 1, -7, 4, 4, '#c7d3de');
    } else if (equippedTool === 'pickaxe') {
      px(ctx, 0, -1, 1.5, 8, PALETTE.trunkLight);
      px(ctx, -2, -7, 7, 2, '#97a6b5');
    } else if (equippedTool === 'hoe') {
      px(ctx, 0, -1, 1.5, 8, PALETTE.trunkLight);
      px(ctx, 0, -7, 4, 2, '#97a6b5');
    } else if (equippedTool === 'watering_can') {
      px(ctx, -1, -2, 5, 4, '#4ea0c9');
      px(ctx, 4, -3, 2, 2, '#90c8e8');
    } else if (equippedTool === 'rod') {
      px(ctx, 0, -8, 1.5, 10, '#8c5d36');
      ctx.strokeStyle = 'rgba(235, 245, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(1, -8);
      ctx.lineTo(10, 2);
      ctx.stroke();
    } else if (equippedTool === 'torch') {
      px(ctx, 0, -3, 1.5, 7, PALETTE.trunkDark);
      px(ctx, -1, -6, 3, 3, PALETTE.flameOuter);
      px(ctx, 0, -7, 1.5, 2, PALETTE.flameCore);
    } else {
      px(ctx, -1, -1, 2, 4, appearance.skinTone);
    }
    ctx.restore();

    ctx.restore();
  }

  drawPlayerSilhouette(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    zoom: number,
    animState: PlayerAnimState,
    animTime: number
  ): void {
    const bob = animState === 'walk' || animState === 'sprint' ? Math.abs(Math.sin(animTime * 11)) * -2 : 0;
    ctx.save();
    ctx.translate(Math.round(screenX), Math.round(screenY));
    ctx.scale(zoom, zoom);
    ctx.strokeStyle = 'rgba(255, 248, 190, 0.92)';
    ctx.fillStyle = 'rgba(72, 215, 235, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-5, -22 + bob, 10, 21, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawVillager(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    zoom: number,
    facing: FacingDirection,
    profession: VillagerProfession,
    animTime: number,
    scheduleState: VillagerScheduleState,
    highlighted: boolean
  ): void {
    ctx.save();
    ctx.translate(Math.round(screenX), Math.round(screenY));
    ctx.scale(zoom, zoom);

    const flipX = facing === 'W' || facing === 'NW' || facing === 'SW';
    if (flipX) ctx.scale(-1, 1);

    const walking =
      scheduleState === 'wandering' || scheduleState === 'going_home' || scheduleState === 'sheltering';
    const bob = walking ? Math.abs(Math.sin(animTime * 9)) * -1.8 : Math.sin(animTime * 2.2) * 0.4;

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 7.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const coatColor =
      profession === 'farmer'
        ? '#4c8f46'
        : profession === 'wood_trader'
          ? '#8c5a34'
          : profession === 'food_trader'
            ? '#c94c4c'
            : profession === 'tailor'
              ? '#9c4e91'
              : profession === 'blacksmith'
                ? '#4a535e'
                : '#337a8c';
    const trimColor =
      profession === 'farmer'
        ? '#d9c47c'
        : profession === 'food_trader'
          ? '#f5f0e1'
          : profession === 'tailor'
            ? '#f5c7eb'
            : '#d9b566';

    px(ctx, -3, -3, 2, 3, PALETTE.boots);
    px(ctx, 1, -3, 2, 3, PALETTE.boots);
    px(ctx, -5, -14 + bob, 10, 11, coatColor);
    px(ctx, -2, -12 + bob, 4, 8, trimColor);

    px(ctx, -4, -22 + bob, 8, 8, PALETTE.skin);
    px(ctx, -2, -19 + bob, 1, 2, '#1c1c24');
    px(ctx, 2, -19 + bob, 1, 2, '#1c1c24');

    if (profession === 'farmer') {
      px(ctx, -6, -23 + bob, 12, 2, '#e3be62');
      px(ctx, -3, -25 + bob, 6, 3, '#c7a048');
    } else if (profession === 'food_trader') {
      px(ctx, -3, -25 + bob, 6, 3, '#ffffff');
    } else if (profession === 'tailor') {
      px(ctx, -4, -24 + bob, 8, 2, '#cf5cb8');
    } else {
      px(ctx, -4, -24 + bob, 8, 2, '#4f3524');
    }

    if (flipX) ctx.scale(-1, 1);

    if (scheduleState === 'sleeping') {
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#a8c8f5';
      ctx.fillText('Zzz', -7, -27 + bob);
    } else if (highlighted) {
      px(ctx, -5, -35 + bob, 10, 7, '#f7eed7');
      px(ctx, -4, -34 + bob, 8, 5, '#ffffff');
      px(ctx, -3, -32 + bob, 1, 1, '#4a6b5b');
      px(ctx, 0, -32 + bob, 1, 1, '#4a6b5b');
      px(ctx, 3, -32 + bob, 1, 1, '#4a6b5b');
    }

    ctx.restore();
  }

  private buildTerrainTiles(): void {
    for (let v = 0; v < 4; v++) {
      this.tileCache.set(`${TileId.GRASS}_${v}`, this.makeTexturedTile(PALETTE.grassBase, PALETTE.grassLight, PALETTE.grassDark, PALETTE.grassSideLeft, PALETTE.grassSideRight, v, true));
      this.tileCache.set(`${TileId.FLOWER_MEADOW}_${v}`, this.makeTexturedTile(PALETTE.flowerMeadowBase, PALETTE.flowerMeadowLight, PALETTE.flowerMeadowDark, PALETTE.grassSideLeft, PALETTE.grassSideRight, v, true));
      this.tileCache.set(`${TileId.JUNGLE_GRASS}_${v}`, this.makeTexturedTile(PALETTE.jungleGrassBase, PALETTE.jungleGrassLight, PALETTE.jungleGrassDark, PALETTE.jungleSideLeft, PALETTE.jungleSideRight, v, true));
      this.tileCache.set(`${TileId.SWAMP_MUD}_${v}`, this.makeTexturedTile(PALETTE.swampMudBase, PALETTE.swampMudLight, PALETTE.swampMudDark, PALETTE.cliffWetEarth, PALETTE.cliffEarthShadow, v));
      this.tileCache.set(`${TileId.SAVANNA_GRASS}_${v}`, this.makeTexturedTile(PALETTE.savannaGrassBase, PALETTE.savannaGrassLight, PALETTE.savannaGrassDark, PALETTE.dirtSideLeft, PALETTE.dirtSideRight, v, true));
      this.tileCache.set(`${TileId.DIRT_PATH}_${v}`, this.makeTexturedTile(PALETTE.dirtBase, PALETTE.dirtLight, PALETTE.dirtDark, PALETTE.dirtSideLeft, PALETTE.dirtSideRight, v));
      this.tileCache.set(`${TileId.FARMLAND}_${v}`, this.makeFarmlandTile(v));
      this.tileCache.set(`${TileId.COBBLESTONE}_${v}`, this.makeCobbleTile(v, false));
      this.tileCache.set(`${TileId.STONE_STAIRS}_${v}`, this.makeCobbleTile(v, true));
      this.tileCache.set(`${TileId.WOOD_FLOOR_INTERIOR}_${v}`, this.makeInteriorFloorTile());
      this.tileCache.set(`${TileId.DOCK_PLANK}_${v}`, this.makeDockTile());
      this.tileCache.set(`${TileId.SAND_SHORE}_${v}`, this.makeTexturedTile(PALETTE.sandShore, '#f7e4ad', PALETTE.sandShoreDark, PALETTE.desertSideLeft, PALETTE.desertSideRight, v));
      this.tileCache.set(`${TileId.DESERT_SAND}_${v}`, this.makeTexturedTile(PALETTE.desertSand, PALETTE.desertLight, PALETTE.desertDark, PALETTE.desertSideLeft, PALETTE.desertSideRight, v));
      this.tileCache.set(`${TileId.SANDSTONE}_${v}`, this.makeTexturedTile(PALETTE.sandstoneBase, PALETTE.sandstoneLight, PALETTE.sandstoneDark, '#8a5930', '#6e4523', v));
      this.tileCache.set(`${TileId.SNOW}_${v}`, this.makeTexturedTile(PALETTE.snowBase, PALETTE.snowLight, PALETTE.snowDark, PALETTE.snowSideLeft, PALETTE.snowSideRight, v));
      this.tileCache.set(`${TileId.ICE}_${v}`, this.makeIceTile(v));
      this.tileCache.set(`${TileId.WOOD_BRIDGE}_${v}`, this.makeBridgeTile());
      this.tileCache.set(`${TileId.DEEP_WATER}_${v}`, this.makeWaterTile(true, v));
      this.tileCache.set(`${TileId.SHALLOW_WATER}_${v}`, this.makeWaterTile(false, v));

      // New terrain tiles (IDs 19..25)
      this.tileCache.set(`${TileId.COURTYARD_PAVER}_${v}`, this.makeCourtyardPaverTile(v));
      this.tileCache.set(`${TileId.CRACKED_SLATE}_${v}`, this.makeCrackedSlateTile(v));
      this.tileCache.set(`${TileId.BASALT_ASH}_${v}`, this.makeBasaltAshTile(v));
      this.tileCache.set(`${TileId.LAVA_CRUST}_${v}`, this.makeLavaCrustTile(v));
      this.tileCache.set(`${TileId.MINI_POND_GRASS}_${v}`, this.makeMiniPondGrassTile(v));
      this.tileCache.set(`${TileId.OVERGROWN_TURF}_${v}`, this.makeOvergrownTurfTile(v));
      this.tileCache.set(`${TileId.STEPPING_STONES}_${v}`, this.makeSteppingStonesTile(v));
    }
  }

  private buildShorelineMasks(): void {
    const kinds: Array<'sand' | 'snow' | 'foam'> = ['sand', 'snow', 'foam'];
    for (const kind of kinds) {
      for (let mask = 1; mask < 16; mask++) {
        const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
        const mainCol =
          kind === 'sand'
            ? PALETTE.sandShore
            : kind === 'snow'
              ? PALETTE.iceLight
              : PALETTE.waterFoam;
        const subCol =
          kind === 'foam' ? 'rgba(150, 231, 250, 0.72)' : 'rgba(255, 255, 255, 0.32)';

        const drawEdge = (x0: number, y0: number, x1: number, y1: number) => {
          const steps = 16;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const pxX = x0 + (x1 - x0) * t;
            const pxY = y0 + (y1 - y0) * t;
            const wave = kind === 'foam' && i % 3 === 1 ? 1.5 : 0;
            px(ctx, pxX - 1, pxY - 0.5 + wave, 2.5, 1.5, mainCol);
            if (i % 2 === 0) {
              px(ctx, pxX - 0.5, pxY + 1 + wave, 2, 1, subCol);
            }
          }
        };

        if (mask & 1) drawEdge(HALF_W, 1.5, TILE_W - 2, HALF_H);
        if (mask & 2) drawEdge(TILE_W - 2, HALF_H, HALF_W, TILE_H - 1.5);
        if (mask & 4) drawEdge(HALF_W, TILE_H - 1.5, 2, HALF_H);
        if (mask & 8) drawEdge(2, HALF_H, HALF_W, 1.5);

        this.shoreMaskCache.set(`${kind}_${mask}`, canvas);
      }
    }
  }

  private makeTexturedTile(
    base: string,
    light: string,
    dark: string,
    sideL: string,
    sideR: string,
    variant: number,
    grassBlades = false
  ): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, base, sideL, sideR, 'rgba(255,255,255,0.08)', 7);

    // 2x pixel micro-dither speckles & overhanging grass tufts
    for (let i = 0; i < 14; i++) {
      const h = (i * 37 + variant * 53) % 97;
      const sx = 12 + (h % 40);
      const sy = 5 + ((h * 13) % 21);
      if (!isInsideIsoDiamond(sx, sy)) continue;
      if ((i + variant) % 2 === 0) {
        px(ctx, sx, sy, 2, 1, light);
        if (grassBlades && i % 3 === 0) {
          px(ctx, sx + 0.5, sy - 1, 1, 1.5, light);
          px(ctx, sx + 1.5, sy, 1, 1, dark);
        }
      } else {
        px(ctx, sx, sy, 1.5, 1, dark);
      }
    }
    if (grassBlades) {
      px(ctx, HALF_W - 2 + (variant % 3), 0, 1.5, 1.5, light);
      px(ctx, HALF_W + 3, 2, 1.5, 1.5, dark);
    }
    return canvas;
  }

  private makeCourtyardPaverTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.courtyardBase, PALETTE.courtyardSideLeft, PALETTE.courtyardSideRight, PALETTE.courtyardDark, 7);
    // Crisp isometric grid joints matching koi-pond courtyard ref #1
    for (let t = -2; t <= 2; t += 2) {
      for (let i = 4; i < 28; i += 2) {
        const x1 = HALF_W + t * 7 + (i - 14) * 1;
        const y1 = 8 + i * 0.5;
        if (isInsideIsoDiamond(x1, y1)) {
          px(ctx, x1, y1, 1, 0.5, PALETTE.courtyardDark);
        }
      }
    }
    if (variant % 2 === 0) {
      px(ctx, 25, 13, 8, 4, PALETTE.courtyardLight);
      px(ctx, 35, 16, 5, 3, PALETTE.oakLeaves2);
    } else {
      px(ctx, 22, 16, 7, 3.5, '#b8a98a');
    }
    return canvas;
  }

  private makeCrackedSlateTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.slateBase, PALETTE.slateSideLeft, PALETTE.slateSideRight, PALETTE.slateDark, 7);
    px(ctx, 20, 11, 12, 4, PALETTE.slateLight);
    px(ctx, 34, 15, 10, 5, PALETTE.slateLight);
    px(ctx, 24 + variant * 2, 13, 5, 1, PALETTE.slateDark);
    px(ctx, 28 + variant * 2, 14, 1.5, 5, PALETTE.slateDark);
    px(ctx, 36, 17, 6, 1, PALETTE.slateDark);
    return canvas;
  }

  private makeBasaltAshTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.basaltBase, PALETTE.basaltSideLeft, PALETTE.basaltSideRight, '#14111a', 7);
    for (let i = 0; i < 16; i++) {
      const h = (i * 41 + variant * 29) % 89;
      const sx = 12 + (h % 40);
      const sy = 6 + ((h * 7) % 19);
      if (isInsideIsoDiamond(sx, sy)) {
        px(ctx, sx, sy, 2, 1.5, i % 3 === 0 ? PALETTE.basaltLight : PALETTE.basaltDark);
      }
    }
    return canvas;
  }

  private makeLavaCrustTile(frame: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.lavaGlowDeep, PALETTE.basaltSideLeft, PALETTE.basaltSideRight, '#2b1318', 7);
    const shift = (frame % 4) * 2;
    px(ctx, 18, 12, 10, 4, PALETTE.lavaCrust);
    px(ctx, 32, 14, 11, 5, PALETTE.lavaCrust);
    px(ctx, 24, 18, 9, 4, PALETTE.lavaCrust);
    px(ctx, 20 + shift * 0.5, 15, 14, 2, PALETTE.lavaGlowMid);
    px(ctx, 28, 10 + shift * 0.3, 4, 10, PALETTE.lavaGlowMid);
    px(ctx, 26 + shift * 0.4, 14, 6, 2, PALETTE.lavaGlowBright);
    px(ctx, 34, 17, 4, 1.5, PALETTE.lavaGlowBright);
    return canvas;
  }

  private makeMiniPondGrassTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.grassBase, PALETTE.grassSideLeft, PALETTE.grassSideRight, PALETTE.grassDark, 7);
    // Embedded 1-tile mini-pond with dark rim & bright caustic shimmer (ref #12 / #6)
    fillOval(ctx, 32 + (variant % 2), 16, 11, 5.5, PALETTE.grassDark, 0.5);
    fillOval(ctx, 32 + (variant % 2), 16.5, 9.5, 4.5, PALETTE.deepWater, 0.5);
    fillOval(ctx, 31.5 + (variant % 2), 17, 8, 3.5, PALETTE.shallowWater, 0.5);
    px(ctx, 28, 16, 5, 1, PALETTE.waterCausticBright);
    px(ctx, 35, 17.5, 3, 1, PALETTE.waterCausticSoft);
    px(ctx, 24, 12, 2, 1.5, PALETTE.grassLight);
    px(ctx, 40, 14, 2, 1.5, PALETTE.grassLight);
    return canvas;
  }

  private makeOvergrownTurfTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.overgrownBase, PALETTE.grassSideLeft, PALETTE.grassSideRight, PALETTE.overgrownDark, 7);
    for (let i = 0; i < 18; i++) {
      const h = (i * 23 + variant * 19) % 83;
      const sx = 14 + (h % 36);
      const sy = 6 + ((h * 11) % 19);
      if (isInsideIsoDiamond(sx, sy)) {
        px(ctx, sx, sy - 1.5, 1, 2.5, PALETTE.overgrownLight);
        px(ctx, sx + 1, sy - 0.5, 1, 2, PALETTE.overgrownDark);
      }
    }
    // Tiny white 4-petal clovers
    px(ctx, 27, 13, 1, 1, '#ffffff');
    px(ctx, 29, 13, 1, 1, '#ffffff');
    px(ctx, 28, 12, 1, 1, '#ffffff');
    px(ctx, 28, 14, 1, 1, '#ffffff');
    return canvas;
  }

  private makeSteppingStonesTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.grassBase, PALETTE.grassSideLeft, PALETTE.grassSideRight, PALETTE.grassDark, 7);
    const stones = [
      [28, 10, 8, 4],
      [21, 15, 9, 4.5],
      [33, 16, 9, 4.5],
      [27, 21, 8, 4],
    ];
    for (let i = 0; i < stones.length; i++) {
      const [sx, sy, sw, sh] = stones[i];
      const ox = (i + variant) % 2;
      fillOval(ctx, sx + ox, sy + 0.5, sw * 0.5 + 0.5, sh * 0.5 + 0.5, PALETTE.ashlarDeep, 0.5);
      fillOval(ctx, sx + ox, sy, sw * 0.5, sh * 0.5, PALETTE.ashlarMid, 0.5);
      fillOval(ctx, sx + ox - 0.5, sy - 0.5, sw * 0.32, sh * 0.32, PALETTE.ashlarLight, 0.5);
    }
    return canvas;
  }

  private makeFarmlandTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, variant % 2 === 0 ? PALETTE.farmlandDry : PALETTE.farmlandWet, '#4d321d', '#3b2514', 'rgba(255,255,255,0.08)', 7);
    for (let i = 0; i < 4; i++) {
      px(ctx, 18 + i * 5.5, 10 + i * 2.8, 12, 2, PALETTE.farmlandFurrow);
      px(ctx, 18 + i * 5.5, 9.5 + i * 2.8, 10, 0.5, '#8c5f3e');
    }
    return canvas;
  }

  private makeCobbleTile(variant: number, stairs: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.cobbleBase, PALETTE.cobbleSideLeft, PALETTE.cobbleSideRight, 'rgba(255,255,255,0.12)', 7);
    const stones = [
      [28, 8],
      [36, 12],
      [20, 14],
      [30, 16],
      [24, 20],
      [34, 21],
    ];
    for (let i = 0; i < stones.length; i++) {
      const [sx, sy] = stones[i];
      px(ctx, sx, sy, 6, 3, (i + variant) % 2 === 0 ? PALETTE.cobbleLight : PALETTE.cobbleDark);
      px(ctx, sx, sy + 2.5, 6, 0.5, PALETTE.ashlarDeep);
    }
    if (stairs) {
      px(ctx, 22, 10, 20, 2.5, PALETTE.ashlarLight);
      px(ctx, 20, 15, 24, 2.5, PALETTE.cobbleDark);
      px(ctx, 22, 20, 20, 2.5, PALETTE.ashlarLight);
    }
    return canvas;
  }

  private makeInteriorFloorTile(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.interiorWoodBase, PALETTE.interiorWoodDark, '#5e3f24', 'rgba(255,235,195,0.14)', 6);
    for (let i = 0; i < 4; i++) {
      px(ctx, 18 + i * 7, 10 + (i % 2) * 5, 12, 1.5, PALETTE.interiorWoodLight);
      px(ctx, 18 + i * 7, 11.5 + (i % 2) * 5, 12, 0.5, PALETTE.interiorWoodDark);
    }
    return canvas;
  }

  private makeDockTile(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.dockPlankBase, PALETTE.dockPlankDark, '#4d3018', PALETTE.dockPlankLight, 4);
    for (let i = -2; i <= 2; i++) {
      px(ctx, 21 + i * 5, 12 + (i % 2) * 3, 14, 1.5, PALETTE.dockPlankLight);
      px(ctx, 21 + i * 5, 13.5 + (i % 2) * 3, 14, 0.5, PALETTE.dockPlankDark);
    }
    px(ctx, 12, 14, 3, 6, PALETTE.trunkDark);
    px(ctx, 49, 14, 3, 6, PALETTE.trunkDark);
    return canvas;
  }

  private makeIceTile(variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.iceBase, '#5293ab', '#3c748a', 'rgba(255,255,255,0.3)', 7);
    px(ctx, 22 + variant * 2, 12, 12, 1.5, PALETTE.iceLight);
    px(ctx, 30, 14, 10, 1, PALETTE.iceLight);
    px(ctx, 26, 18, 8, 1, PALETTE.iceDark);
    return canvas;
  }

  /**
   * High-density pixel Voronoi/cellular water caustics (ref #2, #5, #9).
   * Shallow water reveals sandy/pebbly riverbed underneath crisp animated caustic webs.
   */
  private makeWaterTile(deep: boolean, frame: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    const base = deep ? PALETTE.deepWater : PALETTE.shallowWater;
    isoDiamond(ctx, base, '#163959', '#102b45', 'rgba(184,228,245,0.16)', 4);

    // Cellular Voronoi seeds wrapping seamlessly over isometric diamond
    const phase = (frame % 4) * 3.5;
    const seeds = [
      [18 + phase, 11],
      [32 - phase * 0.4, 8],
      [44 + phase * 0.3, 15],
      [25 + phase * 0.5, 19],
      [39 - phase * 0.5, 22],
      [14, 18],
      [50, 16],
      [32, 27],
    ];

    for (let y = 1; y < TILE_H; y += 0.5) {
      for (let x = 2; x < TILE_W - 2; x += 1) {
        if (!isInsideIsoDiamond(x, y)) continue;
        // Isometric stretch for perspective-accurate Voronoi cells
        let d1 = 9999;
        let d2 = 9999;
        for (let s = 0; s < seeds.length; s++) {
          const sx = seeds[s][0];
          const sy = seeds[s][1];
          const dx = x - sx;
          const dy = (y - sy) * 1.9;
          const dist = dx * dx + dy * dy;
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
        const edge = Math.sqrt(d2) - Math.sqrt(d1);
        if (edge < (deep ? 1.05 : 1.35)) {
          ctx.fillStyle = deep ? PALETTE.deepWaterHighlight : PALETTE.waterCausticBright;
          ctx.fillRect(x, y, 1, 0.5);
        } else if (edge < (deep ? 2.1 : 2.5)) {
          ctx.fillStyle = deep ? '#286ea3' : PALETTE.waterCausticSoft;
          ctx.fillRect(x, y, 1, 0.5);
        } else if (!deep && ((Math.floor(x * 3 + y * 5) % 23) === 0)) {
          // Subtle riverbed sand & pebbles visible through shallow crystal water
          ctx.fillStyle = 'rgba(218, 196, 140, 0.42)';
          ctx.fillRect(x, y, 1.5, 0.5);
        }
      }
    }
    return canvas;
  }

  private makeBridgeTile(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.shallowWater, '#1b4163', '#15344f', 'rgba(255,255,255,0.12)', 4);
    isoDiamond(ctx, PALETTE.woodBridge, PALETTE.woodBridgeDark, '#4d3018', PALETTE.woodBridgeLight, 3);
    for (let i = -2; i <= 2; i++) {
      px(ctx, 20 + i * 5, 12 + (i % 2) * 3, 14, 1.5, PALETTE.woodBridgeLight);
      px(ctx, 20 + i * 5, 13.5 + (i % 2) * 3, 14, 1, PALETTE.woodBridgeDark);
    }
    return canvas;
  }

  private buildNodeSprites(): void {
    const treeDefs: Array<{
      kind: NodeKind;
      style:
        | 'oak'
        | 'birch'
        | 'pine'
        | 'spruce'
        | 'willow'
        | 'sakura'
        | 'autumn'
        | 'jungle'
        | 'palm'
        | 'banana'
        | 'baobab'
        | 'snow_pine'
        | 'gnarled'
        | 'spiral'
        | 'cypress';
      fruit?: string;
    }> = [
      { kind: 'oak_tree', style: 'oak' },
      { kind: 'birch_tree', style: 'birch' },
      { kind: 'pine_tree', style: 'pine' },
      { kind: 'spruce_tree', style: 'spruce' },
      { kind: 'willow_tree', style: 'willow' },
      { kind: 'sakura_tree', style: 'sakura' },
      { kind: 'autumn_maple', style: 'autumn' },
      { kind: 'jungle_tree', style: 'jungle' },
      { kind: 'coconut_palm', style: 'palm', fruit: PALETTE.coconutBrown },
      { kind: 'banana_tree', style: 'banana', fruit: PALETTE.bananaYellow },
      { kind: 'baobab_tree', style: 'baobab' },
      { kind: 'snow_spruce', style: 'snow_pine' },
      { kind: 'apple_tree', style: 'oak', fruit: PALETTE.appleRed },
      { kind: 'mango_tree', style: 'jungle', fruit: PALETTE.mangoGold },
      { kind: 'orange_tree', style: 'oak', fruit: PALETTE.orangeBright },
      { kind: 'berry_tree', style: 'oak', fruit: PALETTE.berryBright },
      { kind: 'gnarled_tree', style: 'gnarled' },
      { kind: 'spiral_tree', style: 'spiral' },
      { kind: 'cypress_tree', style: 'cypress' },
    ];

    for (const t of treeDefs) {
      this.nodeCache.set(`${t.kind}_depleted`, this.makeMushroomStump());
      for (let v = 0; v < 2; v++) {
        for (let stage = 0; stage <= 3; stage++) {
          this.nodeCache.set(`${t.kind}_v${v}_s${stage}_f0`, this.makeOrganicTree(t.style, stage, v, undefined));
          if (t.fruit) {
            this.nodeCache.set(`${t.kind}_v${v}_s${stage}_f1`, this.makeOrganicTree(t.style, stage, v, t.fruit));
          }
        }
      }
    }

    for (let stage = 0; stage <= 3; stage++) {
      this.nodeCache.set(`boulder_v0_s${stage}_f0`, this.makeMossyRock(PALETTE.rockDark, PALETTE.rockMid, PALETTE.rockLight, true, false, undefined, stage));
      this.nodeCache.set(`submerged_boulder_v0_s${stage}_f0`, this.makeSubmergedBoulder(stage));
      this.nodeCache.set(`frozen_boulder_v0_s${stage}_f0`, this.makeMossyRock('#4d6473', '#6a8494', PALETTE.snowLight, false, true, undefined, stage));
      this.nodeCache.set(`desert_rock_v0_s${stage}_f0`, this.makeMossyRock('#8c5730', '#ba7a47', '#dea16b', false, false, undefined, stage));
      this.nodeCache.set(`copper_vein_v0_s${stage}_f0`, this.makeMossyRock(PALETTE.rockDark, PALETTE.rockMid, PALETTE.rockLight, false, false, PALETTE.copperOre, stage));
      this.nodeCache.set(`iron_vein_v0_s${stage}_f0`, this.makeMossyRock(PALETTE.rockDark, PALETTE.rockMid, PALETTE.rockLight, false, false, PALETTE.ironOre, stage));
      this.nodeCache.set(`gold_vein_v0_s${stage}_f0`, this.makeMossyRock(PALETTE.rockDark, PALETTE.rockMid, PALETTE.rockLight, false, false, PALETTE.goldOre, stage));
      this.nodeCache.set(`clay_deposit_v0_s${stage}_f0`, this.makeMossyRock('#6e402e', PALETTE.clayTone, '#cf9174', false, false, undefined, stage));
      this.nodeCache.set(`ice_crystal_v0_s${stage}_f0`, this.makeIceCrystal(stage));
      this.nodeCache.set(`cactus_v0_s${stage}_f0`, this.makeCactus(stage));
    }

    const rockDepleted: Array<[NodeKind, string]> = [
      ['boulder', PALETTE.rockMid],
      ['submerged_boulder', PALETTE.shallowWaterHighlight],
      ['frozen_boulder', '#6a8494'],
      ['desert_rock', '#ba7a47'],
      ['copper_vein', PALETTE.copperOre],
      ['iron_vein', PALETTE.ironOre],
      ['gold_vein', PALETTE.goldOre],
      ['clay_deposit', PALETTE.clayTone],
      ['ice_crystal', '#8fd6eb'],
      ['cactus', '#588547'],
    ];
    for (const [k, c] of rockDepleted) {
      this.nodeCache.set(`${k}_depleted`, this.makePebbles(c));
    }

    this.nodeCache.set('berry_bush_v0_s0_f1', this.makeScallopedBush(true, false, false));
    this.nodeCache.set('berry_bush_v0_s0_f0', this.makeScallopedBush(false, false, false));
    this.nodeCache.set('berry_bush_depleted', this.makePebbles(PALETTE.oakLeaves1));
    this.nodeCache.set('flower_bush_v0_s0_f1', this.makeScallopedBush(false, false, true));
    this.nodeCache.set('flower_bush_v0_s0_f0', this.makeScallopedBush(false, false, true));
    this.nodeCache.set('flower_bush_depleted', this.makePebbles(PALETTE.oakLeaves2));
    this.nodeCache.set('wild_cotton_v0_s0_f1', this.makeScallopedBush(false, true, false));
    this.nodeCache.set('wild_cotton_v0_s0_f0', this.makeScallopedBush(false, true, false));
    this.nodeCache.set('wild_cotton_depleted', this.makePebbles(PALETTE.oakLeaves2));
    this.nodeCache.set('tall_grass_v0_s0_f0', this.makeTallGrass(false));
    this.nodeCache.set('tall_grass_depleted', this.makePebbles('#4f8f48'));
    this.nodeCache.set('ferns_v0_s0_f0', this.makeTallGrass(true));
    this.nodeCache.set('ferns_depleted', this.makePebbles('#2f783a'));
    this.nodeCache.set('herb_patch_v0_s0_f0', this.makeHerbPatch());
    this.nodeCache.set('herb_patch_depleted', this.makePebbles('#4ca85a'));
    this.nodeCache.set('vine_cluster_v0_s0_f0', this.makeVineCluster());
    this.nodeCache.set('vine_cluster_depleted', this.makePebbles(PALETTE.jungleLeaves2));

    for (let v = 0; v < 2; v++) {
      this.nodeCache.set(`mushroom_patch_v${v}_s0_f0`, this.makeMushroomSpecies('agaric', v));
      this.nodeCache.set(`bolete_mushroom_v${v}_s0_f0`, this.makeMushroomSpecies('bolete', v));
      this.nodeCache.set(`agaric_mushroom_v${v}_s0_f0`, this.makeMushroomSpecies('agaric', v));
      this.nodeCache.set(`chanterelle_mushroom_v${v}_s0_f0`, this.makeMushroomSpecies('chanterelle', v));
    }
    this.nodeCache.set('mushroom_patch_depleted', this.makePebbles('#8c5d36'));
    this.nodeCache.set('bolete_mushroom_depleted', this.makePebbles('#78484c'));
    this.nodeCache.set('agaric_mushroom_depleted', this.makePebbles('#d92929'));
    this.nodeCache.set('chanterelle_mushroom_depleted', this.makePebbles('#f59e1b'));

    this.nodeCache.set('hollow_log_v0_s0_f0', this.makeHollowLog());
    this.nodeCache.set('hollow_log_depleted', this.makePebbles('#6e452b'));
    this.nodeCache.set('lily_pad_v0_s0_f0', this.makeLilyPadNode(false));
    this.nodeCache.set('lily_pad_depleted', this.makePebbles('#3b82b5'));
    this.nodeCache.set('lotus_cluster_v0_s0_f0', this.makeLilyPadNode(true));
    this.nodeCache.set('lotus_cluster_depleted', this.makePebbles('#4eb84b'));
    this.nodeCache.set('reeds_v0_s0_f0', this.makeReedsNode());
    this.nodeCache.set('reeds_depleted', this.makePebbles('#486e4b'));
    this.nodeCache.set('desert_bloom_v0_s0_f0', this.makeDesertBloom());
    this.nodeCache.set('desert_bloom_depleted', this.makePebbles('#b89a56'));
  }

  private makeOrganicTree(
    style:
      | 'oak'
      | 'birch'
      | 'pine'
      | 'spruce'
      | 'willow'
      | 'sakura'
      | 'autumn'
      | 'jungle'
      | 'palm'
      | 'banana'
      | 'baobab'
      | 'snow_pine'
      | 'gnarled'
      | 'spiral'
      | 'cypress',
    damageStage: number,
    variant: number,
    fruitColor?: string
  ): SpriteCanvas {
    const isTall =
      style === 'jungle' ||
      style === 'pine' ||
      style === 'spruce' ||
      style === 'snow_pine' ||
      style === 'palm' ||
      style === 'cypress';
    const w = style === 'jungle' || style === 'baobab' || style === 'willow' || style === 'gnarled' ? 88 : 74;
    const h = isTall ? 112 : 96;
    const { canvas, ctx } = makeCanvas(w, h);
    const cx = Math.floor(w * 0.5);
    const groundY = h - 10;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, groundY + 1, style === 'jungle' ? 25 : 19, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Seasonal adaptations for temperate trees
    const seasonalAutumn =
      this.currentSeason === 'AUTUMN' &&
      (style === 'oak' || style === 'birch' || style === 'gnarled' || style === 'willow');
    const seasonalWinter =
      this.currentSeason === 'WINTER' &&
      (style === 'oak' || style === 'birch' || style === 'pine' || style === 'spruce' || style === 'gnarled' || style === 'spiral' || style === 'cypress');

    if (style === 'birch') {
      drawFlaredTrunk(ctx, cx, groundY, 7, 36, '#96a1ab', PALETTE.birchBark, '#f5f8fa', damageStage);
      px(ctx, cx - 2, groundY - 26, 4, 2, PALETTE.birchBarkMark);
      px(ctx, cx, groundY - 17, 3, 2, PALETTE.birchBarkMark);
      px(ctx, cx - 3, groundY - 10, 3, 2, PALETTE.birchBarkMark);
    } else if (style === 'palm' || style === 'banana') {
      const lean = variant === 0 ? -3 : 3;
      for (let seg = 0; seg < 6; seg++) {
        const sy = groundY - 8 - seg * 8;
        const sx = cx + Math.round((seg / 5) * lean);
        px(ctx, sx - 4, sy, 8, 9, seg % 2 === 0 ? '#784c2b' : '#8f5d38');
        px(ctx, sx - 2, sy + 1, 3, 7, '#a87248');
      }
    } else if (style === 'gnarled') {
      // Knotted twisted oak trunk with wide root anchors (ref #4 top left)
      drawFlaredTrunk(ctx, cx - 1, groundY, 13, 34, PALETTE.trunkDark, PALETTE.trunkMid, PALETTE.trunkLight, damageStage);
      px(ctx, cx + 4, groundY - 28, 12, 4, PALETTE.trunkDark);
      px(ctx, cx + 5, groundY - 27, 10, 2.5, PALETTE.trunkMid);
      px(ctx, cx - 11, groundY - 4, 6, 4, PALETTE.trunkDark);
      px(ctx, cx + 7, groundY - 4, 6, 4, PALETTE.trunkDark);
    } else if (style === 'baobab') {
      drawFlaredTrunk(ctx, cx, groundY, 16, 40, '#593b28', '#7d553c', '#9e6f52', damageStage);
    } else {
      drawFlaredTrunk(
        ctx,
        cx,
        groundY,
        style === 'jungle' ? 12 : 9,
        isTall ? 40 : 32,
        PALETTE.trunkDark,
        PALETTE.trunkMid,
        PALETTE.trunkLight,
        damageStage
      );
    }

    if (style === 'pine' || style === 'spruce' || style === 'snow_pine') {
      const dark = style === 'spruce' ? PALETTE.blueSpruce1 : PALETTE.pine1;
      const mid = style === 'spruce' ? PALETTE.blueSpruce2 : PALETTE.pine2;
      const light = style === 'spruce' ? PALETTE.blueSpruce3 : PALETTE.pine3;
      const tiers = [
        { y: groundY - 38, rx: 24, ry: 11 },
        { y: groundY - 54, rx: 19, ry: 10 },
        { y: groundY - 70, rx: 14, ry: 9 },
        { y: groundY - 84, rx: 8, ry: 7 },
      ];
      for (let i = 0; i < tiers.length; i++) {
        if (damageStage >= 3 && i === 0) continue;
        const t = tiers[i];
        drawScallopedCluster(ctx, cx, t.y, t.rx, t.ry, PALETTE.outlineDark, dark, mid, light);
        if (style === 'snow_pine' || seasonalWinter) {
          fillOval(ctx, cx - 2, t.y - t.ry * 0.45, t.rx * 0.65, t.ry * 0.35, PALETTE.snowLight, 0.5);
        }
      }
    } else if (style === 'spiral') {
      // Sculpted spiral topiary tree (ref #4 right column)
      const sh = seasonalAutumn ? PALETTE.autumnShadow : PALETTE.oakShadow;
      const c1 = seasonalAutumn ? PALETTE.autumn1 : PALETTE.oakLeaves1;
      const c2 = seasonalAutumn ? PALETTE.autumn2 : PALETTE.oakLeaves2;
      const c3 = seasonalAutumn ? PALETTE.autumn3 : PALETTE.oakHighlight;
      for (let i = 0; i < 4; i++) {
        const sw = 12 - i * 2;
        const sx = cx + (i % 2 === 0 ? -3 : 3);
        const sy = groundY - 34 - i * 11;
        drawScallopedCluster(ctx, sx, sy, sw, 8, PALETTE.outlineDark, sh, c1, c2, c3);
        if (seasonalWinter) fillOval(ctx, sx, sy - 3, sw * 0.75, 4, PALETTE.snowLight, 0.5);
      }
    } else if (style === 'cypress') {
      const sh = seasonalAutumn ? PALETTE.autumnShadow : PALETTE.pineShadow;
      const c1 = seasonalAutumn ? PALETTE.autumn1 : PALETTE.pine2;
      const c2 = seasonalAutumn ? PALETTE.autumn2 : PALETTE.pine3;
      drawScallopedCluster(ctx, cx, groundY - 40, 12, 16, PALETTE.outlineDark, sh, c1, c2);
      drawScallopedCluster(ctx, cx, groundY - 62, 9, 15, PALETTE.outlineDark, sh, c1, c2);
      drawScallopedCluster(ctx, cx, groundY - 82, 5.5, 11, PALETTE.outlineDark, sh, c1, c2);
      if (seasonalWinter) fillOval(ctx, cx, groundY - 84, 5, 7, PALETTE.snowLight, 0.5);
    } else if (style === 'palm' || style === 'banana') {
      const topY = groundY - 54;
      const topX = cx + (variant === 0 ? -3 : 3);
      const frondLeaf = style === 'banana' ? PALETTE.jungleLeaves3 : PALETTE.oakLeaves2;
      const frondHi = style === 'banana' ? PALETTE.jungleHighlight : PALETTE.oakHighlight;
      for (let a = 0; a < 6; a++) {
        const angle = (a / 6) * Math.PI * 2 + 0.3;
        for (let r = 4; r <= 26; r += 3) {
          const fx = topX + Math.cos(angle) * r;
          const fy = topY + Math.sin(angle) * (r * 0.52) + (r * r) * 0.015;
          px(ctx, fx - 2, fy - 1, 5, 3, r < 15 ? frondHi : frondLeaf);
        }
      }
      if (fruitColor) {
        px(ctx, topX - 4, topY + 2, 4, 4, fruitColor);
        px(ctx, topX + 1, topY + 3, 4, 4, fruitColor);
      }
    } else if (style === 'baobab') {
      const ty = groundY - 46;
      drawScallopedCluster(ctx, cx - 12, ty + 2, 16, 9, PALETTE.outlineDark, PALETTE.baobab1, PALETTE.baobab2, PALETTE.baobab3);
      drawScallopedCluster(ctx, cx + 13, ty + 1, 15, 9, PALETTE.outlineDark, PALETTE.baobab1, PALETTE.baobab2, PALETTE.baobab3);
      drawScallopedCluster(ctx, cx, ty - 7, 22, 11, PALETTE.outlineDark, PALETTE.baobab1, PALETTE.baobab2, PALETTE.baobab3);
    } else if (style === 'willow') {
      const ty = groundY - 46;
      const w1 = seasonalAutumn ? PALETTE.autumn1 : PALETTE.willow1;
      const w2 = seasonalAutumn ? PALETTE.autumn2 : PALETTE.willow2;
      const w3 = seasonalAutumn ? PALETTE.autumn3 : PALETTE.willow3;
      drawScallopedCluster(ctx, cx, ty, 28, 17, PALETTE.outlineDark, w1, w2, w3);
      for (let i = -3; i <= 3; i++) {
        px(ctx, cx + i * 7, ty + 6, 3, 24 - Math.abs(i) * 2, w1);
        px(ctx, cx + i * 7 + 1, ty + 8, 2, 20 - Math.abs(i) * 2, w2);
      }
    } else {
      const sh = seasonalAutumn
        ? PALETTE.autumnShadow
        : style === 'jungle'
          ? PALETTE.jungleShadow
          : style === 'birch'
            ? PALETTE.birchShadow
            : style === 'sakura'
              ? PALETTE.sakuraShadow
              : style === 'autumn'
                ? PALETTE.autumnShadow
                : PALETTE.oakShadow;
      const c1 = seasonalAutumn
        ? PALETTE.autumn1
        : style === 'jungle'
          ? PALETTE.jungleLeaves1
          : style === 'birch'
            ? PALETTE.birchLeaves1
            : style === 'sakura'
              ? PALETTE.sakura1
              : style === 'autumn'
                ? PALETTE.autumn1
                : PALETTE.oakLeaves1;
      const c2 = seasonalAutumn
        ? PALETTE.autumn2
        : style === 'jungle'
          ? PALETTE.jungleLeaves2
          : style === 'birch'
            ? PALETTE.birchLeaves2
            : style === 'sakura'
              ? PALETTE.sakura2
              : style === 'autumn'
                ? PALETTE.autumn2
                : PALETTE.oakLeaves2;
      const c3 = seasonalAutumn
        ? PALETTE.autumn3
        : style === 'jungle'
          ? PALETTE.jungleLeaves3
          : style === 'birch'
            ? PALETTE.birchLeaves3
            : style === 'sakura'
              ? PALETTE.sakura3
              : style === 'autumn'
                ? PALETTE.autumn3
                : PALETTE.oakLeaves3;
      const hi = seasonalAutumn
        ? '#ffd478'
        : style === 'sakura'
          ? PALETTE.sakuraLight
          : style === 'jungle'
            ? PALETTE.jungleHighlight
            : style === 'oak' || style === 'gnarled'
              ? PALETTE.oakHighlight
              : undefined;

      const baseY = style === 'jungle' ? groundY - 50 : groundY - 42;
      const spread = style === 'jungle' ? 16 : 12;
      const lobeOffset = variant === 0 ? -1 : 1;

      drawScallopedCluster(ctx, cx - spread, baseY + 6, 15, 13, PALETTE.outlineDark, sh, c1, c2);
      drawScallopedCluster(ctx, cx + spread, baseY + 6, 15, 13, PALETTE.outlineDark, sh, c1, c2);
      drawScallopedCluster(ctx, cx + lobeOffset * 4, baseY - 2, 18, 16, PALETTE.outlineDark, c1, c2, c3, hi);
      drawScallopedCluster(ctx, cx - 5 * lobeOffset, baseY - 12, 14, 12, PALETTE.outlineDark, c1, c2, c3, hi);

      if (seasonalWinter) {
        fillOval(ctx, cx - 2, baseY - 14, 12, 7, PALETTE.snowLight, 0.5);
        fillOval(ctx, cx - 10, baseY + 1, 7, 4, PALETTE.snowBase, 0.5);
      }

      if (style === 'birch') {
        px(ctx, cx - 4, baseY - 4, 2, 7, PALETTE.birchBark);
        px(ctx, cx + 3, baseY - 2, 2, 5, PALETTE.birchBarkShadow);
      }

      if (style === 'jungle') {
        px(ctx, cx - 18, baseY + 14, 2, 14, PALETTE.jungleLeaves2);
        px(ctx, cx + 16, baseY + 13, 2, 16, PALETTE.jungleLeaves1);
      }

      if (damageStage >= 2) {
        ctx.clearRect(cx + 8, baseY - 8, 9, 9);
      }
    }

    if (fruitColor && style !== 'palm' && style !== 'banana') {
      const cy = groundY - 42;
      const spots = [
        [cx - 12, cy + 2],
        [cx + 6, cy - 3],
        [cx - 2, cy + 5],
        [cx + 11, cy + 4],
      ];
      for (const [fx, fy] of spots) {
        px(ctx, fx, fy, 4, 4, fruitColor);
        px(ctx, fx + 1, fy, 2, 1, '#fff3b8');
      }
      // Fallen fruit nestled under root flare (ref #4)
      px(ctx, cx - 10, groundY - 2, 3, 2.5, fruitColor);
      px(ctx, cx + 8, groundY - 1, 3, 2.5, fruitColor);
    }

    if (seasonalAutumn) {
      px(ctx, cx - 9, groundY - 1, 3, 2, PALETTE.autumn2);
      px(ctx, cx + 7, groundY, 3, 2, PALETTE.autumn3);
    }

    return canvas;
  }

  private makeMushroomStump(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(56, 72);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(28, 63, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    drawFlaredTrunk(ctx, 28, 63, 12, 13, PALETTE.trunkDark, PALETTE.trunkMid, PALETTE.trunkLight, 0);
    fillOval(ctx, 28, 50, 6.5, 3.2, '#deb67e');
    fillOval(ctx, 28, 50, 4, 2, '#ba8e56');
    px(ctx, 18, 58, 3, 3, '#fff0dc');
    px(ctx, 17, 56, 5, 3, '#d94c38');
    px(ctx, 35, 59, 2, 3, '#fff0dc');
    px(ctx, 34, 57, 4, 2, '#eb7a34');
    return canvas;
  }

  private makeScallopedBush(hasBerries: boolean, hasCotton: boolean, hasFlowers: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 42);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(22, 34, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const autumn = this.currentSeason === 'AUTUMN';
    const winter = this.currentSeason === 'WINTER';
    const sh = autumn ? PALETTE.autumnShadow : PALETTE.oakShadow;
    const c1 = autumn ? PALETTE.autumn1 : PALETTE.oakLeaves1;
    const c2 = autumn ? PALETTE.autumn2 : PALETTE.oakLeaves2;
    const c3 = autumn ? PALETTE.autumn3 : PALETTE.oakLeaves3;

    drawScallopedCluster(ctx, 16, 23, 9, 8, PALETTE.outlineDark, sh, c1, c2);
    drawScallopedCluster(ctx, 28, 23, 9, 8, PALETTE.outlineDark, sh, c1, c2);
    drawScallopedCluster(ctx, 22, 19, 10, 9, PALETTE.outlineDark, c1, c2, c3);

    if (winter) {
      fillOval(ctx, 22, 14, 8, 4, PALETTE.snowLight, 0.5);
    } else if (hasBerries) {
      px(ctx, 14, 19, 3, 3, PALETTE.berryRed);
      px(ctx, 24, 16, 3, 3, PALETTE.berryBright);
      px(ctx, 28, 22, 3, 3, PALETTE.berryRed);
      px(ctx, 19, 24, 3, 3, PALETTE.berryBright);
    } else if (hasFlowers) {
      px(ctx, 14, 18, 3, 3, '#ff73b3');
      px(ctx, 23, 15, 3, 3, '#ffe04d');
      px(ctx, 27, 21, 3, 3, '#ff73b3');
      px(ctx, 19, 23, 3, 3, '#ffe04d');
    } else if (hasCotton) {
      px(ctx, 14, 17, 4, 4, '#ffffff');
      px(ctx, 24, 15, 4, 4, '#fffaf2');
      px(ctx, 20, 22, 4, 4, '#ffffff');
    }
    return canvas;
  }

  private makeSubmergedBoulder(damageStage: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(52, 46);
    // Translucent water reflection & sunlit caustic rings around stone (ref #5)
    ctx.strokeStyle = PALETTE.waterCausticBright;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(26, 33, 18, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    px(ctx, 11, 20, 30, 14, '#294861');
    px(ctx, 12, 17, 27, 15, '#8c725e');
    px(ctx, 15, 14, 18, 10, '#bfa184');
    px(ctx, 17, 14, 10, 4, '#dfc4a6');
    // Moss spots & aquatic reeds sprouting from submerged crevices
    px(ctx, 16, 15, 5, 3, PALETTE.oakLeaves2);
    px(ctx, 29, 17, 4, 3, PALETTE.oakHighlight);
    px(ctx, 12, 23, 1.5, 10, '#4bb846');
    px(ctx, 36, 22, 1.5, 11, '#68d656');
    if (damageStage >= 2) px(ctx, 23, 17, 2, 10, '#29333d');
    return canvas;
  }

  private makeMossyRock(
    dark: string,
    mid: string,
    light: string,
    mossy: boolean,
    snowCap: boolean,
    oreColor: string | undefined,
    damageStage = 0
  ): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(48, 44);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(24, 36, 15, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 9, 18, 30, 17, PALETTE.outlineDark);
    px(ctx, 10, 17, 28, 17, dark);
    px(ctx, 13, 12, 21, 18, mid);
    px(ctx, 15, 13, 13, 8, snowCap ? PALETTE.snowLight : light);

    if (mossy) {
      px(ctx, 13, 12, 10, 4, PALETTE.oakLeaves2);
      px(ctx, 15, 12, 6, 2, PALETTE.oakHighlight);
    }
    if (snowCap) {
      px(ctx, 13, 12, 20, 4, PALETTE.snowLight);
    }
    if (oreColor) {
      px(ctx, 16, 19, 4, 4, oreColor);
      px(ctx, 25, 16, 5, 4, oreColor);
      px(ctx, 22, 24, 4, 3, oreColor);
      px(ctx, 26, 16, 2, 2, '#fff5bd');
    }

    if (damageStage >= 1) px(ctx, 19, 18, 2, 9, '#23282e');
    if (damageStage >= 2) px(ctx, 27, 15, 2, 11, '#23282e');
    if (damageStage >= 3) ctx.clearRect(24, 12, 9, 7);
    return canvas;
  }

  private makePebbles(color: string): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 40);
    px(ctx, 15, 29, 5, 3, color);
    px(ctx, 23, 31, 4, 3, color);
    return canvas;
  }

  private makeTallGrass(fern: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 34);
    const c1 = fern ? PALETTE.jungleLeaves2 : PALETTE.oakLeaves2;
    const c2 = fern ? PALETTE.jungleLeaves3 : PALETTE.oakLeaves3;
    px(ctx, 10, 15, 2, 12, c1);
    px(ctx, 15, 10, 2, 17, c2);
    px(ctx, 20, 12, 2, 15, c1);
    px(ctx, 25, 16, 2, 11, PALETTE.oakLeaves1);
    if (fern) {
      px(ctx, 7, 16, 5, 2, c2);
      px(ctx, 24, 15, 5, 2, c2);
    }
    return canvas;
  }

  private makeHerbPatch(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 34);
    px(ctx, 11, 18, 14, 8, PALETTE.oakLeaves1);
    px(ctx, 13, 14, 4, 10, '#55d47a');
    px(ctx, 19, 12, 4, 12, '#73ed99');
    px(ctx, 15, 11, 2, 2, '#d8fff0');
    return canvas;
  }

  private makeVineCluster(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 42);
    px(ctx, 12, 12, 3, 22, PALETTE.jungleLeaves1);
    px(ctx, 18, 10, 3, 24, PALETTE.jungleLeaves2);
    px(ctx, 24, 14, 3, 20, PALETTE.jungleLeaves3);
    px(ctx, 10, 18, 18, 3, PALETTE.jungleHighlight);
    return canvas;
  }

  /**
   * 3 distinct pixel mushroom species in single/trio clusters (ref #3):
   * - bolete: dark warm chestnut cap + thick cream stem
   * - agaric: bright crimson red cap with white speckles + pale stem
   * - chanterelle: flared funnel-shaped golden-amber cap
   */
  private makeMushroomSpecies(kind: 'bolete' | 'agaric' | 'chanterelle', variant: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 38);
    const count = variant === 0 ? 3 : 2;
    const drawMush = (mx: number, my: number, sz: number) => {
      if (kind === 'bolete') {
        px(ctx, mx - 1.5 * sz, my - 3 * sz, 3 * sz, 4 * sz, PALETTE.boleteStem);
        px(ctx, mx - 4 * sz, my - 6.5 * sz, 8 * sz, 4 * sz, PALETTE.boleteCapDark);
        px(ctx, mx - 3 * sz, my - 7.5 * sz, 6 * sz, 3 * sz, PALETTE.boleteCapMid);
      } else if (kind === 'agaric') {
        px(ctx, mx - 1.5 * sz, my - 3.5 * sz, 3 * sz, 4.5 * sz, PALETTE.agaricStem);
        px(ctx, mx - 4 * sz, my - 7 * sz, 8 * sz, 4 * sz, PALETTE.agaricCapRed);
        px(ctx, mx - 2.5 * sz, my - 8 * sz, 5 * sz, 2 * sz, PALETTE.agaricCapRed);
        px(ctx, mx - 2 * sz, my - 6.5 * sz, 1.5, 1.5, '#ffffff');
        px(ctx, mx + 1 * sz, my - 6 * sz, 1.5, 1.5, '#ffffff');
      } else {
        // Funnel chanterelle
        px(ctx, mx - 1 * sz, my - 3 * sz, 2.5 * sz, 4 * sz, PALETTE.chanterelleGold);
        px(ctx, mx - 3.5 * sz, my - 6 * sz, 7 * sz, 3 * sz, PALETTE.chanterelleGold);
        px(ctx, mx - 4.5 * sz, my - 7 * sz, 9 * sz, 2 * sz, PALETTE.chanterelleLight);
      }
    };
    drawMush(19, 28, 1.15);
    drawMush(12, 30, 0.85);
    if (count === 3) drawMush(27, 29, 0.9);
    return canvas;
  }

  private makeHollowLog(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(46, 36);
    px(ctx, 9, 20, 28, 10, PALETTE.trunkDark);
    px(ctx, 11, 19, 24, 6, PALETTE.trunkMid);
    px(ctx, 33, 21, 4, 7, '#1d140e');
    px(ctx, 15, 18, 8, 3, PALETTE.oakLeaves2);
    return canvas;
  }

  private makeLilyPadNode(lotus: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(38, 34);
    fillOval(ctx, 19, 21, 9.5, 5, '#2b6e32', 0.5);
    fillOval(ctx, 18, 20, 7.5, 4, '#4eb84b', 0.5);
    // Crisp triangular notch in lily pad (ref #1)
    px(ctx, 23, 19, 3, 2, PALETTE.shallowWater);
    if (lotus) {
      px(ctx, 16, 13, 6, 5, '#ff8cb8');
      px(ctx, 17, 11, 4, 4, '#ffd9ec');
      px(ctx, 18, 13, 2, 2, '#fff59c');
    } else {
      px(ctx, 20, 15, 4, 4, '#ff9ec2');
      px(ctx, 21, 14, 2, 2, '#fff5a8');
    }
    return canvas;
  }

  private makeReedsNode(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 44);
    px(ctx, 12, 16, 2, 20, '#3e733b');
    px(ctx, 18, 12, 2, 24, '#4e8a47');
    px(ctx, 24, 18, 2, 18, '#3e733b');
    px(ctx, 11, 12, 4, 6, '#75472a');
    px(ctx, 17, 8, 4, 6, '#75472a');
    return canvas;
  }

  private makeCactus(damageStage = 0): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 56);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(20, 49, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 16, 14, 8, 34, PALETTE.cactusDark);
    px(ctx, 18, 14, 4, 34, PALETTE.cactusLight);
    if (damageStage < 2) {
      px(ctx, 8, 22, 8, 5, PALETTE.cactusBase);
      px(ctx, 8, 16, 5, 8, PALETTE.cactusLight);
    }
    if (damageStage < 1) {
      px(ctx, 24, 26, 8, 5, PALETTE.cactusBase);
      px(ctx, 27, 19, 5, 9, PALETTE.cactusBase);
    }
    px(ctx, 17, 10, 6, 4, PALETTE.cactusFlower);
    return canvas;
  }

  private makeDesertBloom(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(34, 32);
    px(ctx, 11, 18, 12, 8, PALETTE.cactusDark);
    px(ctx, 14, 13, 6, 8, PALETTE.cactusLight);
    px(ctx, 15, 9, 4, 4, '#ffd15c');
    return canvas;
  }

  private makeIceCrystal(damageStage = 0): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 52);
    ctx.fillStyle = 'rgba(80,210,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(22, 44, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 18, 12, 8, 30, PALETTE.iceCrystalDark);
    px(ctx, 20, 10, 4, 30, PALETTE.iceCrystalMid);
    px(ctx, 21, 12, 2, 16, PALETTE.iceCrystalLight);

    if (damageStage < 2) px(ctx, 11, 24, 6, 18, PALETTE.iceCrystalMid);
    if (damageStage < 1) {
      px(ctx, 27, 21, 6, 21, PALETTE.iceCrystalDark);
      px(ctx, 28, 21, 3, 14, PALETTE.iceCrystalLight);
    }
    return canvas;
  }

  private buildStructureSprites(): void {
    for (let f = 0; f < 4; f++) {
      this.structureCache.set(`campfire_on_${f}`, this.makeCampfire(true, f));
    }
    this.structureCache.set('campfire_off', this.makeCampfire(false, 0));
    this.structureCache.set('furnace_on_0', this.makeFurnace(true, 0));
    this.structureCache.set('furnace_on_1', this.makeFurnace(true, 1));
    this.structureCache.set('furnace_off', this.makeFurnace(false, 0));
    this.structureCache.set('anvil', this.makeAnvil());
    this.structureCache.set('loom', this.makeLoom());
    this.structureCache.set('carpenter', this.makeCarpenter());
    this.structureCache.set('windmill', this.makeWindmill());
    this.structureCache.set('rain_barrel', this.makeRainBarrel());
    this.structureCache.set('composter', this.makeComposter());
    this.structureCache.set('waystone', this.makeWaystone());
    this.structureCache.set('wardrobe', this.makeWardrobe());
    this.structureCache.set('signpost', this.makeSignpost());
    this.structureCache.set('fence', this.makeFence());
    this.structureCache.set('dock', this.makeDockTile());
    this.structureCache.set('beacon_on', this.makeBeacon(true));
    this.structureCache.set('beacon_off', this.makeBeacon(false));
    this.structureCache.set('shelter', this.makeShelter());
    this.structureCache.set('tent', this.makeTent());
    this.structureCache.set('cottage_on', this.makeVillageHouse(true, true));
    this.structureCache.set('cottage_off', this.makeVillageHouse(false, true));
    this.structureCache.set('village_house_on', this.makeVillageHouse(true, false));
    this.structureCache.set('village_house_off', this.makeVillageHouse(false, false));
    this.structureCache.set('village_stall', this.makeVillageStall());
    this.structureCache.set('village_well', this.makeVillageWell());
    this.structureCache.set('chest', this.makeChest());
    this.structureCache.set('workbench', this.makeWorkbench());
    this.structureCache.set('wall', this.makeWall());
    this.structureCache.set('stone_wall', this.makeStoneWall());
    this.structureCache.set('floor', this.makeFloor());
    this.structureCache.set('stone_bridge', this.makeStoneBridgeTile());
    this.structureCache.set('lantern_on', this.makeLantern(true));
    this.structureCache.set('lantern_off', this.makeLantern(false));

    // New structures from references (#1, #8, animal structures)
    this.structureCache.set('koi_pond', this.makeKoiPond());
    this.structureCache.set('stone_statue', this.makeStoneStatue());
    this.structureCache.set('stone_lantern_on', this.makeStoneLantern(true));
    this.structureCache.set('stone_lantern_off', this.makeStoneLantern(false));
    this.structureCache.set('ruined_pillar', this.makeRuinedPillar());
    this.structureCache.set('wooden_crate', this.makeWoodenCrate());
    this.structureCache.set('clay_pot', this.makeClayPot());
    this.structureCache.set('chicken_coop', this.makeChickenCoop());
    this.structureCache.set('livestock_barn', this.makeLivestockBarn());
    this.structureCache.set('beehive', this.makeBeehive());
    this.structureCache.set('birdhouse', this.makeBirdhouse());
    this.structureCache.set('scarecrow', this.makeScarecrow());
    this.structureCache.set('gazebo', this.makeGazebo());

    const crops: CropKind[] = ['berry', 'wheat', 'carrot', 'pumpkin', 'cotton'];
    for (const c of crops) {
      this.structureCache.set(`farm_${c}_growing`, this.makeFarm(c, false));
      this.structureCache.set(`farm_${c}_ripe`, this.makeFarm(c, true));
    }
  }

  /**
   * Octagonal timber-framed Koi Pond with dark pebble bed, notched lily pads & reeds (ref #1)
   */
  private makeKoiPond(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(96, 68);
    // Outer ink outline & octagonal timber border
    fillOval(ctx, 48, 36, 42, 24, PALETTE.outlineDark, 0.5);
    fillOval(ctx, 48, 35, 40, 22, PALETTE.koiWoodDark, 0.5);
    fillOval(ctx, 48, 34, 38, 20.5, PALETTE.koiWoodMid, 0.5);
    fillOval(ctx, 48, 33, 35, 18.5, PALETTE.koiWoodLight, 0.5);

    // Timber corner mitre lines
    px(ctx, 25, 19, 2, 5, PALETTE.koiWoodDark);
    px(ctx, 69, 19, 2, 5, PALETTE.koiWoodDark);
    px(ctx, 25, 46, 2, 5, PALETTE.koiWoodDark);
    px(ctx, 69, 46, 2, 5, PALETTE.koiWoodDark);

    // Recessed turquoise-teal water basin
    fillOval(ctx, 48, 35, 31, 15.5, '#123d3b', 0.5);
    fillOval(ctx, 48, 36, 30, 14.5, PALETTE.koiWaterDeep, 0.5);
    fillOval(ctx, 48, 36.5, 25, 11.5, PALETTE.koiWaterMid, 0.5);

    // Dark submerged stones & shoreline reeds
    fillOval(ctx, 32, 34, 5, 3, '#224f4e', 0.5);
    fillOval(ctx, 62, 41, 6, 3, '#1a4241', 0.5);
    px(ctx, 33, 25, 1.5, 9, '#497d42');
    px(ctx, 36, 24, 1.5, 10, '#5a9451');
    px(ctx, 64, 35, 1.5, 9, '#497d42');

    // Bright notched lily pads
    fillOval(ctx, 60, 29, 5, 2.8, '#5eb53d', 0.5);
    px(ctx, 62, 28, 2, 1.5, PALETTE.koiWaterMid);
    fillOval(ctx, 31, 41, 4.5, 2.5, '#6ec44a', 0.5);
    // Water surface glints
    px(ctx, 42, 26, 10, 1, PALETTE.waterCausticSoft);
    px(ctx, 38, 28, 6, 1, PALETTE.waterCausticBright);
    return canvas;
  }

  /**
   * Hooded praying stone shrine statue on octagonal pedestal (ref #8)
   */
  private makeStoneStatue(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(56, 76);
    fillOval(ctx, 28, 66, 15, 7, 'rgba(0,0,0,0.32)', 0.5);
    // Pedestal base
    px(ctx, 15, 53, 26, 11, PALETTE.statueOutline);
    px(ctx, 16, 54, 24, 9, PALETTE.ashlarMid);
    px(ctx, 17, 52, 22, 4, PALETTE.ashlarLight);
    px(ctx, 29, 54, 11, 9, PALETTE.ashlarDark);

    // Statue robes & praying sleeves
    px(ctx, 20, 24, 16, 30, PALETTE.statueOutline);
    px(ctx, 21, 25, 14, 28, PALETTE.ashlarMid);
    px(ctx, 22, 25, 6, 28, PALETTE.ashlarLight);
    px(ctx, 29, 25, 6, 28, PALETTE.ashlarDark);

    // Hooded head & serene eyes
    fillOval(ctx, 28, 21, 8, 9, PALETTE.statueOutline, 0.5);
    fillOval(ctx, 28, 21, 7, 8, PALETTE.ashlarLight, 0.5);
    px(ctx, 24, 18, 8, 7, PALETTE.ashlarMid);
    px(ctx, 25, 20, 6, 5, '#d8dce3');
    px(ctx, 26, 22, 1.5, 1, PALETTE.statueOutline);
    px(ctx, 29.5, 22, 1.5, 1, PALETTE.statueOutline);
    // Praying hands
    px(ctx, 26.5, 31, 3, 5, PALETTE.ashlarLight);
    return canvas;
  }

  /**
   * Tōrō stone lantern with square pedestal, fire chamber & pitched cap (ref #8)
   */
  private makeStoneLantern(lit: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 58);
    fillOval(ctx, 22, 51, 11, 5, 'rgba(0,0,0,0.28)', 0.5);
    px(ctx, 14, 42, 16, 8, PALETTE.statueOutline);
    px(ctx, 15, 43, 14, 6, PALETTE.ashlarDark);
    px(ctx, 18, 30, 8, 13, PALETTE.ashlarMid);
    // Firebox window
    px(ctx, 15, 21, 14, 10, PALETTE.statueOutline);
    px(ctx, 16, 22, 12, 8, PALETTE.ashlarLight);
    px(ctx, 19, 24, 6, 5, lit ? PALETTE.flameMid : '#333b42');
    if (lit) px(ctx, 20.5, 25, 3, 3, PALETTE.flameCore);
    // Pitched stone cap + finial
    px(ctx, 11, 17, 22, 5, PALETTE.statueOutline);
    px(ctx, 12, 18, 20, 3, PALETTE.ashlarLight);
    px(ctx, 15, 14, 14, 4, PALETTE.ashlarMid);
    px(ctx, 20, 11, 4, 3, PALETTE.ashlarLight);
    return canvas;
  }

  private makeStoneWall(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(48, 56);
    px(ctx, 6, 16, 36, 34, PALETTE.statueOutline);
    px(ctx, 7, 17, 34, 32, PALETTE.ashlarMid);
    px(ctx, 6, 14, 36, 5, PALETTE.ashlarLight);
    // Ashlar brick lines + creeping moss vine (ref #8 / #10)
    px(ctx, 7, 25, 34, 1, PALETTE.ashlarDeep);
    px(ctx, 7, 33, 34, 1, PALETTE.ashlarDeep);
    px(ctx, 7, 41, 34, 1, PALETTE.ashlarDeep);
    px(ctx, 19, 17, 1, 8, PALETTE.ashlarDeep);
    px(ctx, 29, 26, 1, 7, PALETTE.ashlarDeep);
    px(ctx, 14, 34, 1, 7, PALETTE.ashlarDeep);
    px(ctx, 12, 19, 4, 12, PALETTE.oakLeaves2);
    px(ctx, 14, 24, 5, 4, PALETTE.oakLeaves3);
    return canvas;
  }

  private makeStoneBridgeTile(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 10);
    isoDiamond(ctx, PALETTE.shallowWater, '#1b4163', '#15344f', 'rgba(255,255,255,0.12)', 4);
    isoDiamond(ctx, PALETTE.ashlarMid, PALETTE.ashlarDark, PALETTE.ashlarDeep, PALETTE.ashlarLight, 4);
    for (let i = -2; i <= 2; i++) {
      px(ctx, 20 + i * 5, 12 + (i % 2) * 3, 14, 2, PALETTE.ashlarLight);
      px(ctx, 20 + i * 5, 14 + (i % 2) * 3, 14, 1, PALETTE.ashlarDeep);
    }
    return canvas;
  }

  private makeRuinedPillar(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 72);
    fillOval(ctx, 22, 63, 12, 5, 'rgba(0,0,0,0.28)', 0.5);
    px(ctx, 13, 52, 18, 10, PALETTE.statueOutline);
    px(ctx, 14, 53, 16, 8, PALETTE.ashlarDark);
    px(ctx, 15, 22, 14, 31, PALETTE.statueOutline);
    px(ctx, 16, 23, 12, 29, PALETTE.ashlarMid);
    px(ctx, 16, 23, 5, 29, PALETTE.ashlarLight);
    px(ctx, 16, 33, 12, 1, PALETTE.ashlarDeep);
    px(ctx, 16, 43, 12, 1, PALETTE.ashlarDeep);
    // Broken diagonal top & moss
    px(ctx, 22, 18, 7, 5, PALETTE.ashlarLight);
    px(ctx, 17, 22, 5, 3, PALETTE.oakLeaves2);
    return canvas;
  }

  private makeWoodenCrate(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(38, 38);
    px(ctx, 8, 12, 22, 20, PALETTE.trunkDark);
    px(ctx, 9, 13, 20, 18, PALETTE.woodBridge);
    px(ctx, 9, 13, 20, 3, PALETTE.woodBridgeLight);
    px(ctx, 11, 16, 16, 12, PALETTE.woodBridgeDark);
    // Diagonal cross plank (ref #8)
    for (let i = 0; i < 12; i++) {
      px(ctx, 11 + i * 1.2, 16 + i, 2.5, 2, PALETTE.woodBridgeLight);
      px(ctx, 25 - i * 1.2, 16 + i, 2.5, 2, PALETTE.woodBridge);
    }
    return canvas;
  }

  private makeClayPot(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(32, 36);
    fillOval(ctx, 16, 29, 7, 3, 'rgba(0,0,0,0.25)', 0.5);
    fillOval(ctx, 16, 22, 7.5, 8.5, PALETTE.statueOutline, 0.5);
    fillOval(ctx, 16, 22, 6.5, 7.5, PALETTE.clayTone, 0.5);
    fillOval(ctx, 14, 20, 3.5, 4.5, '#cf9174', 0.5);
    px(ctx, 12, 11, 8, 3, '#b87658');
    px(ctx, 13, 12, 6, 1.5, '#472a1d');
    return canvas;
  }

  private makeChickenCoop(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(64, 62);
    fillOval(ctx, 32, 54, 22, 9, 'rgba(0,0,0,0.26)', 0.5);
    px(ctx, 14, 28, 36, 24, PALETTE.trunkDark);
    px(ctx, 16, 30, 32, 20, PALETTE.woodBridgeLight);
    px(ctx, 11, 18, 42, 14, PALETTE.villageRoof);
    px(ctx, 13, 16, 38, 6, PALETTE.villageRoofLight);
    px(ctx, 25, 36, 14, 14, '#241812');
    px(ctx, 14, 46, 36, 5, '#e8cf79');
    return canvas;
  }

  private makeLivestockBarn(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(104, 102);
    fillOval(ctx, 52, 92, 40, 14, 'rgba(0,0,0,0.32)', 0.5);
    px(ctx, 16, 44, 72, 46, '#b84032');
    px(ctx, 60, 44, 28, 46, '#8c2b20');
    // White cross timber trim
    px(ctx, 16, 44, 4, 46, '#f2ede2');
    px(ctx, 84, 44, 4, 46, '#f2ede2');
    px(ctx, 34, 58, 22, 32, '#5e3820');
    px(ctx, 36, 60, 18, 28, '#7a4b2c');
    // Gambrel barn roof
    ctx.fillStyle = PALETTE.ashlarDark;
    ctx.beginPath();
    ctx.moveTo(52, 10);
    ctx.lineTo(94, 46);
    ctx.lineTo(10, 46);
    ctx.closePath();
    ctx.fill();
    px(ctx, 44, 26, 16, 12, '#e8cf79');
    return canvas;
  }

  private makeBeehive(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 44);
    fillOval(ctx, 20, 37, 10, 4.5, 'rgba(0,0,0,0.24)', 0.5);
    px(ctx, 18, 30, 4, 7, PALETTE.trunkDark);
    fillOval(ctx, 20, 22, 8.5, 10, '#c78c28', 0.5);
    px(ctx, 12, 18, 16, 2.5, '#f2b838');
    px(ctx, 12, 23, 16, 2.5, '#f2b838');
    px(ctx, 18, 25, 4, 4, '#261a10');
    return canvas;
  }

  private makeBirdhouse(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 54);
    px(ctx, 16, 26, 4, 22, PALETTE.trunkDark);
    px(ctx, 10, 14, 16, 14, PALETTE.woodBridgeLight);
    px(ctx, 8, 10, 20, 5, '#4c8f46');
    px(ctx, 16, 18, 4, 4, '#241812');
    return canvas;
  }

  private makeScarecrow(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 62);
    px(ctx, 20, 22, 4, 32, PALETTE.trunkDark);
    px(ctx, 10, 28, 24, 3, PALETTE.trunkMid);
    px(ctx, 15, 25, 14, 15, '#c94c4c');
    px(ctx, 17, 14, 10, 10, '#e87a24');
    px(ctx, 13, 11, 18, 3, '#e3be62');
    px(ctx, 16, 7, 12, 5, '#cfa03c');
    return canvas;
  }

  private makeGazebo(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(96, 98);
    fillOval(ctx, 48, 86, 34, 13, 'rgba(0,0,0,0.28)', 0.5);
    px(ctx, 20, 74, 56, 10, PALETTE.ashlarLight);
    px(ctx, 24, 40, 5, 36, '#f5eedc');
    px(ctx, 67, 40, 5, 36, '#f5eedc');
    px(ctx, 45, 38, 5, 36, '#d9d0be');
    ctx.fillStyle = PALETTE.oakLeaves1;
    ctx.beginPath();
    ctx.moveTo(48, 10);
    ctx.lineTo(86, 42);
    ctx.lineTo(10, 42);
    ctx.closePath();
    ctx.fill();
    px(ctx, 26, 56, 44, 5, '#e8dec3');
    return canvas;
  }

  private makeCampfire(lit: boolean, frame: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 42);
    px(ctx, 10, 29, 24, 8, PALETTE.rockDark);
    px(ctx, 14, 27, 16, 8, PALETTE.trunkDark);
    px(ctx, 12, 32, 5, 4, PALETTE.rockMid);
    px(ctx, 27, 32, 5, 4, PALETTE.rockMid);
    px(ctx, 19, 34, 6, 4, PALETTE.rockLight);
    if (lit) {
      const h = (frame % 2) * 2;
      px(ctx, 16, 17 - h, 12, 14 + h, PALETTE.flameOuter);
      px(ctx, 18, 14 - h, 8, 14 + h, PALETTE.flameMid);
      px(ctx, 20, 18 - h, 4, 8, PALETTE.flameCore);
    }
    return canvas;
  }

  private makeFurnace(lit: boolean, frame: number): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(52, 58);
    px(ctx, 12, 22, 28, 30, PALETTE.cobbleDark);
    px(ctx, 14, 20, 24, 28, PALETTE.rockMid);
    px(ctx, 18, 10, 14, 14, PALETTE.rockDark);
    px(ctx, 17, 36, 18, 14, '#1b1d24');
    if (lit) {
      px(ctx, 19, 39 - frame, 14, 10 + frame, PALETTE.flameOuter);
      px(ctx, 22, 41, 8, 8, PALETTE.flameCore);
    }
    return canvas;
  }

  private makeAnvil(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(42, 38);
    px(ctx, 14, 24, 14, 10, PALETTE.trunkDark);
    px(ctx, 10, 16, 22, 6, '#39414a');
    px(ctx, 8, 15, 26, 4, '#7d8a99');
    return canvas;
  }

  private makeLoom(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(48, 52);
    px(ctx, 11, 14, 4, 32, PALETTE.trunkDark);
    px(ctx, 33, 14, 4, 32, PALETTE.trunkDark);
    px(ctx, 11, 14, 26, 4, PALETTE.woodBridgeLight);
    px(ctx, 15, 20, 18, 18, '#e8d7b7');
    px(ctx, 15, 28, 18, 6, '#c94c5c');
    return canvas;
  }

  private makeCarpenter(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(48, 46);
    px(ctx, 8, 22, 32, 8, PALETTE.woodBridgeLight);
    px(ctx, 10, 30, 5, 12, PALETTE.trunkDark);
    px(ctx, 33, 30, 5, 12, PALETTE.trunkDark);
    px(ctx, 15, 18, 14, 4, '#c7d3de');
    return canvas;
  }

  private makeWindmill(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(96, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(48, 116, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 24, 88, 48, 26, PALETTE.cobbleDark);
    px(ctx, 26, 90, 44, 22, PALETTE.cobbleBase);
    px(ctx, 28, 44, 40, 46, PALETTE.villagePlaster);
    px(ctx, 50, 44, 18, 46, PALETTE.villagePlasterShadow);
    ctx.fillStyle = PALETTE.villageRoof;
    ctx.beginPath();
    ctx.moveTo(48, 16);
    ctx.lineTo(74, 48);
    ctx.lineTo(22, 48);
    ctx.closePath();
    ctx.fill();
    px(ctx, 41, 92, 14, 22, PALETTE.woodBridgeDark);
    ctx.strokeStyle = PALETTE.trunkDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(82, 74);
    ctx.moveTo(82, 24);
    ctx.lineTo(14, 74);
    ctx.stroke();

    ctx.fillStyle = 'rgba(247, 240, 220, 0.85)';
    ctx.fillRect(16, 26, 18, 14);
    ctx.fillRect(62, 60, 18, 14);
    ctx.fillRect(62, 26, 18, 14);
    ctx.fillRect(16, 60, 18, 14);
    px(ctx, 44, 45, 8, 8, PALETTE.trunkDark);
    return canvas;
  }

  private makeRainBarrel(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(38, 44);
    px(ctx, 11, 14, 16, 24, PALETTE.woodBridge);
    px(ctx, 13, 12, 12, 4, PALETTE.shallowWater);
    px(ctx, 11, 19, 16, 2, '#5c6670');
    px(ctx, 11, 30, 16, 2, '#5c6670');
    return canvas;
  }

  private makeComposter(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 40);
    px(ctx, 10, 16, 20, 18, PALETTE.trunkDark);
    px(ctx, 12, 14, 16, 16, PALETTE.woodBridge);
    px(ctx, 13, 15, 14, 5, '#427d37');
    return canvas;
  }

  private makeWaystone(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(46, 70);
    px(ctx, 14, 50, 18, 12, PALETTE.rockDark);
    px(ctx, 16, 20, 14, 34, PALETTE.rockMid);
    px(ctx, 20, 26, 6, 12, PALETTE.beaconGlow);
    px(ctx, 21, 14, 4, 6, '#b8f7ff');
    return canvas;
  }

  private makeWardrobe(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(46, 56);
    px(ctx, 11, 14, 24, 34, PALETTE.woodBridgeDark);
    px(ctx, 13, 16, 20, 30, PALETTE.woodBridge);
    px(ctx, 17, 20, 12, 16, '#b5e3f5');
    px(ctx, 22, 34, 2, 3, '#f2c94c');
    return canvas;
  }

  private makeSignpost(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 46);
    px(ctx, 16, 20, 4, 22, PALETTE.trunkDark);
    px(ctx, 8, 14, 20, 10, PALETTE.woodBridgeLight);
    px(ctx, 10, 17, 16, 2, PALETTE.trunkDark);
    return canvas;
  }

  private makeFence(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 40);
    px(ctx, 9, 14, 5, 20, PALETTE.trunkDark);
    px(ctx, 30, 14, 5, 20, PALETTE.trunkDark);
    px(ctx, 8, 18, 28, 3, PALETTE.woodBridgeLight);
    px(ctx, 8, 26, 28, 3, PALETTE.woodBridge);
    return canvas;
  }

  private makeBeacon(active: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(56, 84);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(28, 75, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 14, 62, 28, 12, PALETTE.rockDark);
    px(ctx, 18, 34, 20, 30, PALETTE.rockMid);
    px(ctx, 21, 22, 14, 16, PALETTE.rockLight);
    if (active) {
      px(ctx, 23, 14, 10, 10, PALETTE.beaconGlow);
      px(ctx, 25, 0, 6, 16, 'rgba(102,240,255,0.65)');
      px(ctx, 25, 40, 6, 10, PALETTE.beaconGlow);
    } else {
      px(ctx, 23, 16, 10, 8, '#37474f');
    }
    return canvas;
  }

  private makeShelter(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(76, 74);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(38, 65, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 14, 30, 48, 32, PALETTE.trunkDark);
    ctx.fillStyle = PALETTE.woodBridge;
    ctx.beginPath();
    ctx.moveTo(38, 8);
    ctx.lineTo(66, 40);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.woodBridgeLight;
    ctx.beginPath();
    ctx.moveTo(38, 8);
    ctx.lineTo(38, 40);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fill();
    px(ctx, 29, 38, 18, 24, '#241812');
    px(ctx, 34, 46, 8, 6, '#f5a642');
    return canvas;
  }

  private makeTent(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(76, 70);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(38, 61, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.tentCanvasDark;
    ctx.beginPath();
    ctx.moveTo(38, 10);
    ctx.lineTo(66, 54);
    ctx.lineTo(38, 58);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.tentCanvas;
    ctx.beginPath();
    ctx.moveTo(38, 10);
    ctx.lineTo(10, 54);
    ctx.lineTo(38, 58);
    ctx.closePath();
    ctx.fill();

    px(ctx, 36, 9, 4, 48, PALETTE.tentTrim);
    px(ctx, 10, 52, 56, 4, PALETTE.tentTrim);
    px(ctx, 37, 6, 2, 5, '#e8c456');

    ctx.fillStyle = '#261b12';
    ctx.beginPath();
    ctx.moveTo(38, 28);
    ctx.lineTo(49, 56);
    ctx.lineTo(27, 56);
    ctx.closePath();
    ctx.fill();
    px(ctx, 34, 44, 8, 8, '#f5b342');
    return canvas;
  }

  private makeVillageHouse(lit: boolean, playerCottage: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(102, 104);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(51, 92, 38, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 18, 46, 66, 44, PALETTE.villagePlaster);
    px(ctx, 56, 46, 28, 44, PALETTE.villagePlasterShadow);
    px(ctx, 18, 46, 5, 44, PALETTE.trunkDark);
    px(ctx, 79, 46, 5, 44, PALETTE.trunkDark);
    px(ctx, 18, 64, 66, 3, PALETTE.trunkDark);
    px(ctx, 18, 84, 66, 6, PALETTE.cobbleDark);

    const roofDark = playerCottage ? PALETTE.cottageThatchDark : PALETTE.villageRoof;
    const roofLight = playerCottage ? PALETTE.cottageThatchLight : PALETTE.villageRoofLight;

    ctx.fillStyle = roofDark;
    ctx.beginPath();
    ctx.moveTo(51, 10);
    ctx.lineTo(92, 50);
    ctx.lineTo(10, 50);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = roofLight;
    ctx.beginPath();
    ctx.moveTo(51, 10);
    ctx.lineTo(51, 50);
    ctx.lineTo(10, 50);
    ctx.closePath();
    ctx.fill();

    px(ctx, 68, 14, 10, 22, PALETTE.cobbleDark);
    px(ctx, 66, 12, 14, 4, PALETTE.rockLight);

    px(ctx, 32, 62, 16, 28, PALETTE.woodBridgeDark);
    px(ctx, 44, 75, 3, 3, '#f2c94c');
    px(ctx, 58, 56, 14, 14, lit ? '#ffe07d' : '#3d4f5c');
    px(ctx, 58, 62, 14, 2, PALETTE.trunkDark);
    px(ctx, 64, 56, 2, 14, PALETTE.trunkDark);
    px(ctx, 56, 70, 18, 4, PALETTE.trunkDark);
    px(ctx, 58, 68, 4, 3, '#f26d7d');
    px(ctx, 67, 68, 4, 3, '#ffe066');
    return canvas;
  }

  private makeVillageStall(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(64, 62);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(32, 54, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 12, 20, 4, 32, PALETTE.trunkDark);
    px(ctx, 48, 20, 4, 32, PALETTE.trunkDark);
    px(ctx, 10, 36, 44, 15, PALETTE.woodBridge);
    px(ctx, 10, 36, 44, 3, PALETTE.woodBridgeLight);

    for (let i = 0; i < 6; i++) {
      px(ctx, 8 + i * 8, 12, 8, 12, i % 2 === 0 ? '#d9483b' : '#f7f0dc');
    }
    px(ctx, 17, 32, 9, 4, PALETTE.appleRed);
    px(ctx, 33, 32, 10, 4, PALETTE.mangoGold);
    return canvas;
  }

  private makeVillageWell(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(56, 62);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(28, 54, 18, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    px(ctx, 12, 36, 32, 16, PALETTE.cobbleDark);
    px(ctx, 14, 35, 28, 5, PALETTE.cobbleLight);
    px(ctx, 18, 38, 20, 6, PALETTE.shallowWater);

    px(ctx, 15, 16, 4, 20, PALETTE.trunkDark);
    px(ctx, 37, 16, 4, 20, PALETTE.trunkDark);
    px(ctx, 10, 10, 36, 8, PALETTE.villageRoof);
    px(ctx, 26, 18, 3, 12, '#d4b66f');
    return canvas;
  }

  private makeChest(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(36, 36);
    px(ctx, 8, 16, 20, 14, PALETTE.woodBridgeDark);
    px(ctx, 9, 14, 18, 14, PALETTE.woodBridge);
    px(ctx, 9, 14, 18, 4, PALETTE.woodBridgeLight);
    px(ctx, 8, 20, 20, 2, '#545f69');
    px(ctx, 16, 19, 4, 4, '#f2c94c');
    return canvas;
  }

  private makeWorkbench(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(44, 44);
    px(ctx, 8, 22, 28, 10, PALETTE.woodBridgeLight);
    px(ctx, 8, 30, 6, 10, PALETTE.trunkDark);
    px(ctx, 30, 30, 6, 10, PALETTE.trunkDark);
    px(ctx, 12, 24, 10, 4, '#d9d0b8');
    px(ctx, 26, 23, 6, 3, '#97a6b5');
    return canvas;
  }

  private makeWall(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(40, 56);
    px(ctx, 10, 16, 6, 34, PALETTE.trunkDark);
    px(ctx, 17, 13, 6, 37, PALETTE.trunkLight);
    px(ctx, 24, 16, 6, 34, PALETTE.trunkDark);
    px(ctx, 8, 26, 24, 4, PALETTE.woodBridge);
    px(ctx, 8, 38, 24, 4, PALETTE.woodBridgeDark);
    return canvas;
  }

  private makeFloor(): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 6);
    isoDiamond(ctx, PALETTE.woodBridgeLight, PALETTE.woodBridgeDark, '#4a2e16', PALETTE.woodBridge, 3);
    return canvas;
  }

  private makeFarm(crop: CropKind, ripe: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(TILE_W, TILE_H + 6);
    isoDiamond(ctx, '#6b472b', '#4d321d', '#3b2514', '#855a38', 3);
    px(ctx, 22, 11, 20, 10, crop === 'wheat' && ripe ? '#d9ba4c' : PALETTE.oakLeaves2);
    if (ripe) {
      if (crop === 'wheat') {
        px(ctx, 24, 8, 3, 9, '#f2d04e');
        px(ctx, 31, 9, 3, 9, '#f2d04e');
        px(ctx, 37, 8, 3, 9, '#f2d04e');
      } else if (crop === 'carrot') {
        px(ctx, 26, 14, 4, 4, '#f2722e');
        px(ctx, 34, 16, 4, 4, '#f2722e');
      } else if (crop === 'pumpkin') {
        px(ctx, 26, 12, 10, 8, '#eb6f24');
        px(ctx, 30, 10, 2, 3, PALETTE.oakLeaves1);
      } else if (crop === 'cotton') {
        px(ctx, 25, 13, 4, 4, '#ffffff');
        px(ctx, 34, 14, 4, 4, '#ffffff');
      } else {
        px(ctx, 25, 13, 3, 3, PALETTE.berryBright);
        px(ctx, 33, 15, 3, 3, PALETTE.berryRed);
        px(ctx, 29, 17, 3, 3, PALETTE.berryBright);
      }
    }
    return canvas;
  }

  private makeLantern(active: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(32, 48);
    px(ctx, 14, 16, 4, 28, PALETTE.trunkDark);
    px(ctx, 14, 14, 10, 3, PALETTE.trunkLight);
    px(ctx, 20, 17, 6, 8, active ? PALETTE.flameMid : '#4a555c');
    if (active) px(ctx, 21, 19, 4, 4, PALETTE.flameCore);
    return canvas;
  }

  private buildLandmarkSprites(): void {
    const kinds: LandmarkKind[] = [
      'abandoned_camp',
      'ancient_ruins',
      'treasure_cache',
      'crystal_formation',
      'standing_stones',
      'sakura_shrine',
      'mossy_fountain',
    ];
    for (const k of kinds) {
      this.landmarkCache.set(`${k}_fresh`, this.makeLandmark(k, false));
      this.landmarkCache.set(`${k}_looted`, this.makeLandmark(k, true));
    }
  }

  private makeLandmark(kind: LandmarkKind, looted: boolean): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(84, 88);
    if (kind === 'abandoned_camp') {
      px(ctx, 20, 56, 38, 12, PALETTE.rockDark);
      px(ctx, 28, 48, 18, 10, '#403834');
      px(ctx, 48, 44, 14, 14, looted ? '#5c4028' : '#b8833e');
    } else if (kind === 'ancient_ruins' || kind === 'standing_stones') {
      // Multi-pillar shrine stone ruin look inspired by ref #8
      px(ctx, 14, 30, 12, 40, PALETTE.ashlarMid);
      px(ctx, 56, 34, 12, 36, PALETTE.ashlarDark);
      px(ctx, 32, 18, 18, 52, PALETTE.ashlarLight);
      px(ctx, 14, 30, 12, 3, PALETTE.oakLeaves2);
      if (!looted) px(ctx, 38, 28, 6, 7, PALETTE.beaconGlow);
    } else if (kind === 'treasure_cache') {
      px(ctx, 24, 46, 34, 20, '#7a4d29');
      px(ctx, 26, 41, 30, 9, looted ? '#5c3a1e' : '#e0b043');
      if (!looted) px(ctx, 38, 48, 6, 6, '#fff08a');
    } else if (kind === 'sakura_shrine') {
      px(ctx, 20, 26, 6, 46, '#c73a32');
      px(ctx, 56, 26, 6, 46, '#c73a32');
      px(ctx, 14, 20, 54, 7, '#a62c24');
      px(ctx, 18, 30, 46, 4, '#c73a32');
      if (!looted) px(ctx, 38, 52, 7, 9, '#ffe082');
    } else if (kind === 'mossy_fountain') {
      px(ctx, 18, 50, 46, 18, PALETTE.cobbleDark);
      px(ctx, 22, 48, 38, 7, PALETTE.shallowWater);
      px(ctx, 36, 26, 12, 26, PALETTE.rockLight);
      px(ctx, 39, 22, 6, 6, PALETTE.waterFoam);
    } else {
      px(ctx, 34, 14, 14, 52, PALETTE.iceCrystalMid);
      px(ctx, 22, 28, 12, 38, PALETTE.iceCrystalDark);
      px(ctx, 48, 26, 12, 40, PALETTE.iceCrystalLight);
    }
    return canvas;
  }

  private buildItemIcons(): void {
    const allItems: ItemId[] = [
      'wood_log', 'stick', 'stone', 'stone_brick', 'fiber', 'coal', 'copper_ore', 'iron_ore', 'gold_ore',
      'copper_ingot', 'iron_ingot', 'gold_ingot', 'clay', 'brick', 'rope', 'cloth',
      'slime_gel', 'feather', 'ice_shard', 'wool', 'leather',
      'dye_red', 'dye_blue', 'dye_gold', 'dye_emerald', 'dye_violet', 'dye_rose',
      'berry', 'apple', 'mango', 'orange', 'coconut', 'banana', 'cactus_fruit',
      'cooked_berry', 'baked_apple', 'raw_meat', 'cooked_meat', 'egg', 'cooked_egg',
      'milk_bottle', 'honeycomb', 'herb_mint', 'mushroom_bolete', 'mushroom_agaric', 'mushroom_chanterelle',
      'raw_trout', 'raw_piranha', 'raw_perch', 'golden_koi', 'cooked_fish',
      'wheat', 'carrot', 'pumpkin', 'cotton', 'flour', 'bread', 'fruit_salad',
      'hearty_stew', 'carrot_soup', 'pumpkin_pie', 'berry_jam', 'herb_tea',
      'berry_seed', 'wheat_seed', 'carrot_seed', 'pumpkin_seed', 'cotton_seed',
      'stone_axe', 'stone_pickaxe', 'copper_axe', 'copper_pickaxe', 'iron_axe', 'iron_pickaxe',
      'fishing_rod', 'hoe', 'watering_can', 'shears', 'torch', 'explorer_lantern', 'wooden_raft',
      'straw_hat', 'explorer_cap', 'wool_beanie', 'flower_crown', 'miner_helmet', 'jungle_bandana',
      'traveler_tunic', 'summer_dress', 'wool_parka', 'rain_slicker', 'jungle_vest',
      'desert_robe', 'forest_overalls', 'royal_cloak',
      'leather_boots', 'snowshoes', 'swim_flippers', 'cargo_pants', 'pleated_skirt',
      'small_satchel', 'ranger_pack', 'expedition_pack', 'crystal_pack', 'warm_scarf', 'lucky_charm',
      'campfire_kit', 'bridge_kit', 'stone_bridge_kit', 'dock_kit', 'beacon_kit', 'shelter_kit', 'tent_kit', 'cottage_kit',
      'wooden_chest', 'wooden_wall', 'stone_wall_kit', 'wooden_floor', 'fence_kit', 'signpost_kit',
      'workbench', 'furnace_kit', 'anvil_kit', 'loom_kit', 'carpenter_kit', 'windmill_kit',
      'rain_barrel_kit', 'composter_kit', 'waystone_kit', 'wardrobe_kit',
      'koi_pond_kit', 'stone_statue_kit', 'stone_lantern_kit', 'ruined_pillar_kit', 'crate_kit', 'clay_pot_kit',
      'chicken_coop_kit', 'livestock_barn_kit', 'beehive_kit', 'birdhouse_kit', 'scarecrow_kit', 'gazebo_kit',
      'empty_bottle', 'water_bottle', 'water_container', 'lantern_kit',
    ];

    for (const id of allItems) {
      const icon = this.makeItemIcon(id);
      this.itemIconCache.set(id, icon);
      this.itemIconDataUrls.set(id, icon.toDataURL());
    }
  }

  private makeItemIcon(id: ItemId): SpriteCanvas {
    const { canvas, ctx } = makeCanvas(24, 24);
    const drawOre = (c1: string, c2: string) => {
      px(ctx, 5, 7, 14, 11, PALETTE.rockDark);
      px(ctx, 6, 6, 12, 10, PALETTE.rockMid);
      px(ctx, 8, 9, 4, 4, c1);
      px(ctx, 13, 12, 4, 3, c1);
      px(ctx, 12, 8, 2, 2, c2);
    };
    const drawIngot = (c1: string, c2: string) => {
      px(ctx, 4, 9, 16, 8, c1);
      px(ctx, 6, 7, 12, 6, c2);
    };
    const drawDye = (col: string) => {
      px(ctx, 9, 4, 6, 3, '#a6c4d4');
      px(ctx, 7, 7, 10, 12, '#cce7f5');
      px(ctx, 8, 10, 8, 8, col);
    };
    const drawTool = (headCol: string, isPick: boolean) => {
      px(ctx, 10, 6, 3, 15, PALETTE.trunkLight);
      if (isPick) px(ctx, 4, 4, 15, 4, headCol);
      else px(ctx, 12, 4, 8, 6, headCol);
    };
    const drawHat = (col: string) => {
      px(ctx, 4, 13, 16, 3, col);
      px(ctx, 7, 7, 10, 6, col);
    };
    const drawTunic = (col: string, trim: string) => {
      px(ctx, 5, 6, 14, 13, col);
      px(ctx, 3, 6, 3, 6, col);
      px(ctx, 18, 6, 3, 6, col);
      px(ctx, 10, 6, 4, 11, trim);
    };
    const drawPack = (col: string, buckle: string) => {
      px(ctx, 6, 6, 12, 14, col);
      px(ctx, 8, 4, 8, 3, col);
      px(ctx, 8, 12, 8, 5, buckle);
    };
    const drawFish = (col: string, fin: string) => {
      px(ctx, 6, 9, 12, 6, col);
      px(ctx, 4, 10, 3, 4, fin);
      px(ctx, 15, 11, 2, 2, '#1c1c24');
    };
    const drawBowl = (soupCol: string) => {
      px(ctx, 5, 13, 14, 6, '#7a4d2b');
      px(ctx, 7, 10, 10, 4, soupCol);
      px(ctx, 10, 5, 2, 3, '#fff5cc');
    };

    switch (id) {
      case 'wood_log': px(ctx, 4, 8, 16, 8, PALETTE.trunkDark); px(ctx, 5, 9, 14, 6, PALETTE.trunkLight); px(ctx, 17, 9, 3, 6, '#d9b17c'); break;
      case 'stick': px(ctx, 5, 14, 14, 3, PALETTE.trunkDark); px(ctx, 6, 11, 12, 3, PALETTE.trunkLight); break;
      case 'stone': px(ctx, 5, 7, 14, 11, PALETTE.rockDark); px(ctx, 6, 6, 11, 10, PALETTE.rockMid); px(ctx, 8, 7, 6, 4, PALETTE.rockLight); break;
      case 'stone_brick': px(ctx, 4, 7, 16, 10, PALETTE.ashlarDark); px(ctx, 5, 8, 14, 8, PALETTE.ashlarMid); px(ctx, 6, 9, 12, 2, PALETTE.ashlarLight); break;
      case 'fiber': px(ctx, 6, 14, 12, 4, PALETTE.oakLeaves2); px(ctx, 8, 6, 3, 12, PALETTE.oakLeaves3); break;
      case 'coal': drawOre('#24272e', '#4d5461'); break;
      case 'copper_ore': drawOre(PALETTE.copperOre, PALETTE.copperBright); break;
      case 'iron_ore': drawOre(PALETTE.ironOre, '#e8f1f8'); break;
      case 'gold_ore': drawOre(PALETTE.goldOre, PALETTE.goldBright); break;
      case 'copper_ingot': drawIngot('#b05d2c', PALETTE.copperBright); break;
      case 'iron_ingot': drawIngot('#758491', '#d9e3eb'); break;
      case 'gold_ingot': drawIngot('#cfa023', PALETTE.goldBright); break;
      case 'clay': px(ctx, 6, 8, 12, 10, PALETTE.clayTone); px(ctx, 8, 9, 6, 4, '#cf9174'); break;
      case 'brick': px(ctx, 5, 9, 14, 8, '#b54d38'); px(ctx, 7, 10, 10, 2, '#d46850'); break;
      case 'rope': px(ctx, 6, 8, 12, 8, '#cfb070'); px(ctx, 9, 10, 6, 4, '#8c6e3b'); break;
      case 'cloth': px(ctx, 5, 7, 14, 10, '#f2ede2'); px(ctx, 7, 9, 10, 6, '#d9d0be'); break;
      case 'slime_gel': px(ctx, 7, 9, 10, 10, '#5ad669'); px(ctx, 9, 11, 4, 4, '#b8ffc0'); break;
      case 'feather': px(ctx, 6, 6, 12, 10, '#f7f7f7'); px(ctx, 11, 14, 2, 5, '#c4b8a1'); break;
      case 'ice_shard': px(ctx, 10, 3, 4, 18, PALETTE.iceCrystalMid); px(ctx, 11, 5, 2, 10, PALETTE.iceCrystalLight); break;
      case 'wool': px(ctx, 6, 8, 12, 10, '#e3ded6'); px(ctx, 8, 6, 8, 10, '#ffffff'); break;
      case 'leather': px(ctx, 5, 6, 14, 12, '#8c532b'); px(ctx, 7, 8, 10, 8, '#b37140'); break;
      case 'dye_red': drawDye('#e03e4d'); break;
      case 'dye_blue': drawDye('#3b82d6'); break;
      case 'dye_gold': drawDye('#f0bd35'); break;
      case 'dye_emerald': drawDye('#39ab66'); break;
      case 'dye_violet': drawDye('#9b52c9'); break;
      case 'dye_rose': drawDye('#f078a8'); break;
      case 'berry': px(ctx, 10, 4, 4, 3, PALETTE.oakLeaves2); px(ctx, 6, 9, 6, 6, PALETTE.berryRed); px(ctx, 12, 11, 6, 6, PALETTE.berryBright); break;
      case 'apple': px(ctx, 11, 4, 2, 3, PALETTE.trunkDark); px(ctx, 6, 7, 12, 12, PALETTE.appleRed); px(ctx, 8, 9, 3, 4, '#ff7373'); break;
      case 'mango': px(ctx, 7, 7, 10, 12, PALETTE.mangoGold); px(ctx, 8, 13, 8, 5, '#f2722e'); break;
      case 'orange': px(ctx, 6, 7, 12, 12, PALETTE.orangeBright); px(ctx, 8, 9, 4, 4, '#ffb554'); break;
      case 'coconut': px(ctx, 6, 7, 12, 12, '#694329'); px(ctx, 9, 9, 3, 3, '#382213'); break;
      case 'banana': px(ctx, 6, 8, 12, 10, PALETTE.bananaYellow); px(ctx, 15, 6, 3, 3, '#694329'); break;
      case 'cactus_fruit': px(ctx, 7, 6, 10, 13, '#d9386b'); px(ctx, 9, 8, 5, 7, '#ff789e'); break;
      case 'cooked_berry': drawBowl('#ff7242'); break;
      case 'baked_apple': px(ctx, 6, 8, 12, 11, '#b83c2a'); px(ctx, 8, 10, 5, 5, '#f59c42'); break;
      case 'raw_meat': px(ctx, 5, 8, 14, 9, '#cf3c48'); px(ctx, 15, 11, 3, 3, '#fff2eb'); break;
      case 'cooked_meat': px(ctx, 5, 8, 14, 9, '#7a3e22'); px(ctx, 15, 11, 3, 3, '#f0dec9'); break;
      case 'egg': px(ctx, 8, 6, 8, 12, '#fffaf0'); break;
      case 'cooked_egg': px(ctx, 5, 8, 14, 9, '#fff9eb'); px(ctx, 9, 10, 6, 5, '#f5b82e'); break;
      case 'milk_bottle': drawDye('#ffffff'); break;
      case 'honeycomb': px(ctx, 6, 7, 12, 10, '#f5b82e'); px(ctx, 8, 9, 4, 4, '#ffe57f'); px(ctx, 13, 12, 3, 3, '#d98a1c'); break;
      case 'herb_mint': px(ctx, 7, 10, 5, 8, '#4cb866'); px(ctx, 12, 7, 5, 11, '#73ed99'); break;
      case 'mushroom_bolete': px(ctx, 10, 12, 4, 7, PALETTE.boleteStem); px(ctx, 6, 6, 12, 6, PALETTE.boleteCapMid); break;
      case 'mushroom_agaric': px(ctx, 10, 12, 4, 7, PALETTE.agaricStem); px(ctx, 6, 6, 12, 6, PALETTE.agaricCapRed); px(ctx, 8, 8, 2, 2, '#fff'); break;
      case 'mushroom_chanterelle': px(ctx, 10, 12, 4, 7, PALETTE.chanterelleGold); px(ctx, 5, 6, 14, 6, PALETTE.chanterelleLight); break;
      case 'raw_trout': drawFish('#5894ad', '#f0826d'); break;
      case 'raw_piranha': drawFish('#c94848', '#8c2828'); break;
      case 'raw_perch': drawFish('#6fb858', '#e8b648'); break;
      case 'golden_koi': drawFish('#f5c842', '#ff6e42'); break;
      case 'cooked_fish': drawFish('#a66334', '#f0dec9'); break;
      case 'wheat': px(ctx, 10, 5, 4, 14, '#edd05c'); px(ctx, 7, 7, 3, 8, '#d9b53b'); break;
      case 'carrot': px(ctx, 9, 9, 6, 11, '#f07229'); px(ctx, 9, 5, 6, 4, PALETTE.oakLeaves2); break;
      case 'pumpkin': px(ctx, 5, 9, 14, 10, '#e86f24'); px(ctx, 11, 6, 2, 4, PALETTE.oakLeaves1); break;
      case 'cotton': px(ctx, 7, 7, 10, 10, '#ffffff'); px(ctx, 8, 16, 8, 3, PALETTE.oakLeaves1); break;
      case 'flour': px(ctx, 6, 7, 12, 12, '#f7f2e4'); px(ctx, 8, 10, 8, 6, '#e0d6c1'); break;
      case 'bread': px(ctx, 5, 9, 14, 9, '#cf9448'); px(ctx, 7, 8, 10, 4, '#ebba6a'); break;
      case 'fruit_salad': drawBowl('#f26d7d'); break;
      case 'hearty_stew': drawBowl('#c9582e'); break;
      case 'carrot_soup': drawBowl('#f59836'); break;
      case 'pumpkin_pie': px(ctx, 5, 11, 14, 7, '#e87828'); px(ctx, 10, 9, 4, 4, '#ffffff'); break;
      case 'berry_jam': drawDye('#c93256'); break;
      case 'herb_tea': drawBowl('#52b868'); break;
      case 'berry_seed': px(ctx, 7, 14, 10, 5, '#6b472b'); px(ctx, 10, 7, 4, 7, PALETTE.oakLeaves3); break;
      case 'wheat_seed': px(ctx, 8, 12, 8, 6, '#d9ba4c'); break;
      case 'carrot_seed': px(ctx, 8, 12, 8, 6, '#eb7c3b'); break;
      case 'pumpkin_seed': px(ctx, 8, 12, 8, 6, '#f2d9b8'); break;
      case 'cotton_seed': px(ctx, 8, 12, 8, 6, '#e3e8eb'); break;
      case 'stone_axe': drawTool(PALETTE.rockMid, false); break;
      case 'stone_pickaxe': drawTool(PALETTE.rockMid, true); break;
      case 'copper_axe': drawTool(PALETTE.copperOre, false); break;
      case 'copper_pickaxe': drawTool(PALETTE.copperOre, true); break;
      case 'iron_axe': drawTool('#c9d5e0', false); break;
      case 'iron_pickaxe': drawTool('#c9d5e0', true); break;
      case 'fishing_rod': px(ctx, 6, 17, 12, 3, PALETTE.trunkLight); px(ctx, 16, 6, 2, 12, '#b0b8bf'); break;
      case 'hoe': px(ctx, 10, 6, 3, 15, PALETTE.trunkLight); px(ctx, 10, 5, 8, 3, PALETTE.rockMid); break;
      case 'watering_can': px(ctx, 7, 10, 10, 9, '#4ea0c9'); px(ctx, 17, 10, 3, 3, '#89cceb'); break;
      case 'shears': px(ctx, 7, 7, 4, 11, '#b8c4cf'); px(ctx, 13, 7, 4, 11, '#b8c4cf'); break;
      case 'torch': px(ctx, 10, 10, 4, 11, PALETTE.trunkDark); px(ctx, 8, 4, 8, 7, PALETTE.flameOuter); break;
      case 'explorer_lantern': px(ctx, 8, 7, 8, 12, '#ffe066'); px(ctx, 7, 5, 10, 2, '#5c6670'); break;
      case 'wooden_raft': px(ctx, 4, 9, 16, 8, PALETTE.woodBridgeLight); px(ctx, 4, 13, 16, 2, PALETTE.trunkDark); break;
      case 'straw_hat': drawHat('#e6c260'); break;
      case 'explorer_cap': drawHat(PALETTE.cloakMid); break;
      case 'wool_beanie': drawHat('#d94c5c'); break;
      case 'flower_crown': drawHat('#68b85c'); px(ctx, 9, 10, 3, 3, '#ff85b3'); break;
      case 'miner_helmet': drawHat('#e8b638'); px(ctx, 11, 9, 3, 3, '#fff7a8'); break;
      case 'jungle_bandana': drawHat('#d9483b'); break;
      case 'traveler_tunic': drawTunic(PALETTE.cloakMid, '#e8c456'); break;
      case 'summer_dress': drawTunic('#f2859a', '#ffffff'); break;
      case 'wool_parka': drawTunic('#6f9eb5', '#ffffff'); break;
      case 'rain_slicker': drawTunic('#f0c435', '#3b4248'); break;
      case 'jungle_vest': drawTunic('#527d41', '#c7a065'); break;
      case 'desert_robe': drawTunic('#ebe0c0', '#d4a348'); break;
      case 'forest_overalls': drawTunic('#4c75a6', '#7d5233'); break;
      case 'royal_cloak': drawTunic('#8a3eb0', '#f5c842'); break;
      case 'leather_boots': px(ctx, 6, 8, 5, 11, '#784221'); px(ctx, 13, 8, 5, 11, '#784221'); break;
      case 'snowshoes': px(ctx, 5, 10, 6, 9, '#d9b57e'); px(ctx, 13, 10, 6, 9, '#d9b57e'); break;
      case 'swim_flippers': px(ctx, 5, 9, 6, 11, '#2ea8c9'); px(ctx, 13, 9, 6, 11, '#2ea8c9'); break;
      case 'cargo_pants': px(ctx, 6, 6, 5, 13, '#525f45'); px(ctx, 13, 6, 5, 13, '#525f45'); break;
      case 'pleated_skirt': px(ctx, 5, 8, 14, 10, '#d65a78'); break;
      case 'small_satchel': drawPack('#8c532b', '#d9c48c'); break;
      case 'ranger_pack': drawPack('#6b4728', '#e8c456'); break;
      case 'expedition_pack': drawPack('#4f7a3e', '#d9c48c'); break;
      case 'crystal_pack': drawPack('#47a8c9', '#d4fbff'); break;
      case 'warm_scarf': px(ctx, 5, 8, 14, 6, '#d94848'); px(ctx, 13, 14, 4, 6, '#b83232'); break;
      case 'lucky_charm': px(ctx, 8, 8, 8, 8, '#f5c842'); px(ctx, 10, 10, 4, 4, '#66f0ff'); break;
      case 'campfire_kit': px(ctx, 4, 15, 16, 5, PALETTE.rockMid); px(ctx, 9, 5, 6, 9, PALETTE.flameMid); break;
      case 'bridge_kit':
      case 'dock_kit': px(ctx, 3, 7, 18, 3, PALETTE.woodBridgeLight); px(ctx, 3, 12, 18, 3, PALETTE.woodBridge); break;
      case 'stone_bridge_kit': px(ctx, 3, 7, 18, 4, PALETTE.ashlarLight); px(ctx, 3, 12, 18, 4, PALETTE.ashlarDark); break;
      case 'beacon_kit': px(ctx, 7, 15, 10, 6, PALETTE.rockDark); px(ctx, 10, 3, 4, 5, PALETTE.beaconGlow); break;
      case 'shelter_kit':
      case 'tent_kit':
      case 'cottage_kit':
        px(ctx, 5, 10, 14, 10, id === 'cottage_kit' ? PALETTE.villagePlaster : PALETTE.tentCanvas);
        px(ctx, 4, 6, 16, 5, id === 'cottage_kit' ? PALETTE.villageRoof : PALETTE.woodBridgeLight);
        break;
      case 'wooden_chest': px(ctx, 4, 8, 16, 11, PALETTE.woodBridge); px(ctx, 10, 12, 4, 4, '#f2c94c'); break;
      case 'wooden_wall':
      case 'fence_kit': px(ctx, 5, 5, 4, 15, PALETTE.trunkDark); px(ctx, 15, 5, 4, 15, PALETTE.trunkDark); px(ctx, 4, 11, 16, 3, PALETTE.woodBridge); break;
      case 'stone_wall_kit': px(ctx, 4, 7, 16, 12, PALETTE.ashlarMid); px(ctx, 4, 6, 16, 3, PALETTE.ashlarLight); break;
      case 'wooden_floor': px(ctx, 4, 7, 16, 10, PALETTE.woodBridgeLight); break;
      case 'signpost_kit': px(ctx, 10, 12, 4, 8, PALETTE.trunkDark); px(ctx, 5, 6, 14, 7, PALETTE.woodBridgeLight); break;
      case 'workbench':
      case 'carpenter_kit': px(ctx, 4, 10, 16, 5, PALETTE.woodBridgeLight); px(ctx, 5, 15, 3, 5, PALETTE.trunkDark); px(ctx, 16, 15, 3, 5, PALETTE.trunkDark); break;
      case 'furnace_kit': px(ctx, 6, 6, 12, 14, PALETTE.rockMid); px(ctx, 9, 13, 6, 6, PALETTE.flameMid); break;
      case 'anvil_kit': px(ctx, 5, 9, 14, 5, '#7d8a99'); px(ctx, 8, 14, 8, 6, '#39414a'); break;
      case 'loom_kit': px(ctx, 6, 5, 12, 15, PALETTE.woodBridge); px(ctx, 9, 8, 6, 9, '#f07898'); break;
      case 'windmill_kit': px(ctx, 8, 8, 8, 12, PALETTE.villagePlaster); px(ctx, 5, 5, 14, 4, PALETTE.villageRoof); break;
      case 'rain_barrel_kit': px(ctx, 7, 6, 10, 14, PALETTE.woodBridge); px(ctx, 9, 6, 6, 3, PALETTE.shallowWater); break;
      case 'composter_kit': px(ctx, 6, 8, 12, 11, PALETTE.trunkDark); px(ctx, 8, 8, 8, 4, '#56a648'); break;
      case 'waystone_kit': px(ctx, 8, 4, 8, 16, PALETTE.rockMid); px(ctx, 10, 7, 4, 6, PALETTE.beaconGlow); break;
      case 'wardrobe_kit': px(ctx, 6, 5, 12, 15, PALETTE.woodBridgeDark); px(ctx, 9, 8, 6, 8, '#b5e3f5'); break;
      case 'koi_pond_kit': px(ctx, 4, 8, 16, 10, PALETTE.koiWoodMid); px(ctx, 6, 10, 12, 6, PALETTE.koiWaterMid); px(ctx, 10, 12, 4, 2, '#f57628'); break;
      case 'stone_statue_kit': px(ctx, 8, 5, 8, 14, PALETTE.ashlarLight); px(ctx, 6, 16, 12, 4, PALETTE.ashlarDark); break;
      case 'stone_lantern_kit': px(ctx, 7, 6, 10, 4, PALETTE.ashlarLight); px(ctx, 9, 10, 6, 5, PALETTE.flameMid); px(ctx, 8, 15, 8, 5, PALETTE.ashlarDark); break;
      case 'ruined_pillar_kit': px(ctx, 8, 5, 8, 15, PALETTE.ashlarMid); px(ctx, 8, 5, 4, 4, PALETTE.oakLeaves2); break;
      case 'crate_kit': px(ctx, 5, 6, 14, 13, PALETTE.woodBridge); px(ctx, 7, 8, 10, 9, PALETTE.woodBridgeLight); break;
      case 'clay_pot_kit': px(ctx, 7, 8, 10, 11, PALETTE.clayTone); px(ctx, 9, 6, 6, 2, '#cf9174'); break;
      case 'chicken_coop_kit': px(ctx, 5, 10, 14, 9, PALETTE.woodBridgeLight); px(ctx, 4, 6, 16, 5, PALETTE.villageRoof); break;
      case 'livestock_barn_kit': px(ctx, 4, 9, 16, 11, '#b84032'); px(ctx, 4, 6, 16, 4, PALETTE.ashlarDark); break;
      case 'beehive_kit': px(ctx, 7, 6, 10, 12, '#f5b82e'); px(ctx, 10, 12, 4, 4, '#261a10'); break;
      case 'birdhouse_kit': px(ctx, 8, 6, 8, 11, PALETTE.woodBridgeLight); px(ctx, 6, 5, 12, 3, '#4c8f46'); break;
      case 'scarecrow_kit': px(ctx, 10, 10, 4, 10, PALETTE.trunkDark); px(ctx, 6, 10, 12, 3, '#c94c4c'); px(ctx, 9, 6, 6, 4, '#e87a24'); break;
      case 'gazebo_kit': px(ctx, 5, 9, 14, 10, '#f5eedc'); px(ctx, 4, 5, 16, 5, PALETTE.oakLeaves1); break;
      case 'empty_bottle': drawDye('#cce7f5'); break;
      case 'water_bottle':
      case 'water_container': drawDye('#3b82b5'); break;
      case 'lantern_kit': px(ctx, 8, 7, 8, 12, PALETTE.flameMid); px(ctx, 7, 5, 10, 2, '#3b4248'); break;
    }
    return canvas;
  }

  private buildWildlifeSprites(): void {
    const kinds: WildlifeKind[] = [
      'chicken', 'duck', 'cow', 'sheep', 'pig', 'deer', 'rabbit', 'fox',
      'frog', 'butterfly', 'songbird', 'snail', 'slime',
      'koi_fish', 'stone_golem', 'turtle', 'crab', 'owl', 'firefly',
      'mountain_goat', 'arctic_fox', 'parrot', 'monkey', 'camel',
      'sand_lizard', 'wild_boar', 'wolf', 'honeybee',
    ];

    for (const k of kinds) {
      for (let f = 0; f < 2; f++) {
        const isLarge = k === 'stone_golem' || k === 'camel' || k === 'cow';
        const { canvas, ctx } = makeCanvas(isLarge ? 36 : 30, isLarge ? 36 : 30);
        const hop = f === 1 ? -1.8 : 0;
        const ox = isLarge ? 4 : 1;
        const oy = isLarge ? 6 : 1;

        switch (k) {
          case 'chicken':
            px(ctx, ox + 9, oy + 15 + hop, 10, 7, '#f7f2e8');
            px(ctx, ox + 15, oy + 11 + hop, 5, 5, '#ffffff');
            px(ctx, ox + 20, oy + 13 + hop, 3, 2, '#f5a623');
            px(ctx, ox + 17, oy + 9 + hop, 2, 2, '#d93848');
            px(ctx, ox + 11, oy + 22, 2, 3, '#f5a623');
            px(ctx, ox + 15, oy + 22, 2, 3, '#f5a623');
            break;
          case 'duck':
            px(ctx, ox + 8, oy + 15 + hop, 11, 6, '#7a5e42');
            px(ctx, ox + 16, oy + 10 + hop, 5, 6, '#2d7a4a');
            px(ctx, ox + 21, oy + 12 + hop, 3, 2, '#f5b82e');
            px(ctx, ox + 11, oy + 21, 2, 3, '#f5b82e');
            break;
          case 'cow':
            px(ctx, ox + 5, oy + 12 + hop, 16, 10, '#f5f2eb');
            px(ctx, ox + 8, oy + 14 + hop, 5, 4, '#3b2e26');
            px(ctx, ox + 19, oy + 10 + hop, 6, 7, '#f5f2eb');
            px(ctx, ox + 7, oy + 22, 3, 4, '#3b2e26');
            px(ctx, ox + 17, oy + 22, 3, 4, '#3b2e26');
            break;
          case 'sheep':
            px(ctx, ox + 6, oy + 13 + hop, 14, 9, '#fffcf2');
            px(ctx, ox + 18, oy + 13 + hop, 5, 5, '#3b3531');
            px(ctx, ox + 9, oy + 22, 2, 4, '#3b3531');
            px(ctx, ox + 16, oy + 22, 2, 4, '#3b3531');
            break;
          case 'pig':
            px(ctx, ox + 6, oy + 14 + hop, 14, 8, '#f5a3b0');
            px(ctx, ox + 18, oy + 13 + hop, 5, 6, '#e68c9b');
            px(ctx, ox + 8, oy + 22, 2, 3, '#c76e7c');
            px(ctx, ox + 16, oy + 22, 2, 3, '#c76e7c');
            break;
          case 'deer':
            px(ctx, ox + 7, oy + 13 + hop, 12, 7, '#a66b38');
            px(ctx, ox + 16, oy + 8 + hop, 4, 7, '#b87a44');
            px(ctx, ox + 16, oy + 4 + hop, 2, 4, '#e3c79e');
            px(ctx, ox + 8, oy + 20, 2, 5, '#7a4b25');
            px(ctx, ox + 16, oy + 20, 2, 5, '#7a4b25');
            break;
          case 'rabbit':
            px(ctx, ox + 8, oy + 16 + hop, 10, 6, '#e8e0d5');
            px(ctx, ox + 10, oy + 10 + hop, 2, 6, '#e8e0d5');
            px(ctx, ox + 14, oy + 10 + hop, 2, 6, '#e8e0d5');
            break;
          case 'fox':
            px(ctx, ox + 6, oy + 14 + hop, 11, 7, '#db6a2e');
            px(ctx, ox + 15, oy + 11 + hop, 5, 5, '#db6a2e');
            px(ctx, ox + 3, oy + 15 + hop, 4, 4, '#fff2e6');
            px(ctx, ox + 8, oy + 21, 2, 3, '#4f2916');
            px(ctx, ox + 15, oy + 21, 2, 3, '#4f2916');
            break;
          case 'frog':
            px(ctx, ox + 9, oy + 17 + hop * 2, 10, 6, '#56b848');
            px(ctx, ox + 11, oy + 15 + hop * 2, 2, 2, '#fff5a8');
            px(ctx, ox + 16, oy + 15 + hop * 2, 2, 2, '#fff5a8');
            break;
          case 'butterfly':
            px(ctx, ox + 13, oy + 11 + hop, 2, 6, '#2c2233');
            px(ctx, ox + (f === 0 ? 7 : 10), oy + 9 + hop, 6, 6, '#ff8ac4');
            px(ctx, ox + (f === 0 ? 15 : 13), oy + 9 + hop, 6, 6, '#ffd454');
            break;
          case 'songbird':
            px(ctx, ox + 9, oy + 13 + hop, 8, 6, '#5ca8e6');
            px(ctx, ox + 17, oy + 13 + hop, 3, 2, '#f5b82e');
            px(ctx, ox + 10, oy + 14 + hop, 5, 3, '#fff08a');
            break;
          case 'snail':
            px(ctx, ox + 7, oy + 18, 14, 4, '#d9ba8c');
            px(ctx, ox + 9, oy + 12, 8, 7, '#9e6238');
            px(ctx, ox + 11, oy + 14, 4, 3, '#cfa376');
            break;
          case 'slime':
            px(ctx, ox + 7, oy + 15 + hop, 14, 9, '#3dba52');
            px(ctx, ox + 9, oy + 13 + hop, 10, 8, '#66e073');
            px(ctx, ox + 10, oy + 17 + hop, 2, 2, '#1b2b1d');
            px(ctx, ox + 16, oy + 17 + hop, 2, 2, '#1b2b1d');
            break;
          case 'koi_fish':
            px(ctx, ox + 7, oy + 13 + hop * 0.5, 13, 6, '#f56a28');
            px(ctx, ox + 11, oy + 14 + hop * 0.5, 5, 4, '#ffffff');
            px(ctx, ox + (f === 0 ? 4 : 5), oy + 13.5, 4, 5, '#ff8c42');
            px(ctx, ox + 17, oy + 15, 1.5, 1.5, '#1b1b24');
            break;
          case 'stone_golem':
            // Gentle stone golem carrying mossy log (ref #10!)
            px(ctx, 6, 14 + hop, 24, 15, PALETTE.statueOutline);
            px(ctx, 7, 15 + hop, 22, 13, PALETTE.ashlarLight);
            px(ctx, 9, 17 + hop, 5, 3, '#ffe478');
            px(ctx, 21, 17 + hop, 5, 3, '#ffe478');
            px(ctx, 13, 22 + hop, 10, 1.5, '#474f5c');
            // Moss-wrapped log hoisted on shoulder
            px(ctx, 4, 7 + hop, 28, 5, PALETTE.trunkDark);
            px(ctx, 6, 8 + hop, 24, 3, PALETTE.trunkMid);
            px(ctx, 12, 7 + hop, 6, 3, PALETTE.oakLeaves2);
            px(ctx, 11, 29, 4, 5, PALETTE.ashlarDark);
            px(ctx, 21, 29, 4, 5, PALETTE.ashlarDark);
            break;
          case 'turtle':
            px(ctx, ox + 6, oy + 14 + hop * 0.5, 14, 8, '#366b3a');
            px(ctx, ox + 8, oy + 12 + hop * 0.5, 10, 6, '#5ca156');
            px(ctx, ox + 19, oy + 16, 4, 4, '#70b868');
            px(ctx, ox + 8, oy + 22, 3, 2, '#5ca156');
            px(ctx, ox + 16, oy + 22, 3, 2, '#5ca156');
            break;
          case 'crab':
            px(ctx, ox + 8, oy + 16 + hop, 12, 6, '#e04838');
            px(ctx, ox + 6, oy + 13 + hop, 4, 4, '#ff6e54');
            px(ctx, ox + 18, oy + 13 + hop, 4, 4, '#ff6e54');
            px(ctx, ox + 8, oy + 22, 2, 3, '#c43225');
            px(ctx, ox + 18, oy + 22, 2, 3, '#c43225');
            break;
          case 'owl':
            px(ctx, ox + 9, oy + 10 + hop, 10, 12, '#7d563c');
            px(ctx, ox + 11, oy + 14 + hop, 6, 7, '#e8d7be');
            px(ctx, ox + 10, oy + 11 + hop, 3, 3, '#ffe478');
            px(ctx, ox + 15, oy + 11 + hop, 3, 3, '#ffe478');
            break;
          case 'firefly':
            px(ctx, ox + 12, oy + 14 + hop, 4, 3, '#383024');
            px(ctx, ox + 14, oy + 15 + hop, 4, 4, '#fff078');
            px(ctx, ox + 11, oy + (f === 0 ? 11 : 12) + hop, 4, 3, 'rgba(220,248,255,0.8)');
            break;
          case 'mountain_goat':
            px(ctx, ox + 6, oy + 13 + hop, 14, 8, '#ebe6dc');
            px(ctx, ox + 18, oy + 9 + hop, 5, 6, '#f7f4ed');
            px(ctx, ox + 16, oy + 6 + hop, 5, 3, '#73685c');
            px(ctx, ox + 8, oy + 21, 2, 4, '#595046');
            px(ctx, ox + 16, oy + 21, 2, 4, '#595046');
            break;
          case 'arctic_fox':
            px(ctx, ox + 6, oy + 14 + hop, 12, 7, '#f2f7fa');
            px(ctx, ox + 16, oy + 11 + hop, 5, 5, '#ffffff');
            px(ctx, ox + 2, oy + 15 + hop, 5, 4, '#d9eaf2');
            px(ctx, ox + 8, oy + 21, 2, 3, '#a6bec9');
            px(ctx, ox + 15, oy + 21, 2, 3, '#a6bec9');
            break;
          case 'parrot':
            px(ctx, ox + 10, oy + 10 + hop, 8, 10, '#eb3b3b');
            px(ctx, ox + 11, oy + 14 + hop, 5, 6, '#3b82d6');
            px(ctx, ox + 18, oy + 12 + hop, 3, 3, '#f5c842');
            break;
          case 'monkey':
            px(ctx, ox + 8, oy + 13 + hop, 11, 8, '#7a4b29');
            px(ctx, ox + 16, oy + 9 + hop, 6, 6, '#9c6238');
            px(ctx, ox + 17, oy + 11 + hop, 4, 3, '#e8b990');
            px(ctx, ox + 5, oy + 11 + hop, 4, 2, '#7a4b29');
            break;
          case 'camel':
            px(ctx, 7, 14 + hop, 18, 9, '#d4a668');
            px(ctx, 12, 10 + hop, 6, 5, '#c29252');
            px(ctx, 23, 8 + hop, 5, 9, '#d4a668');
            px(ctx, 9, 23, 2.5, 6, '#a87c42');
            px(ctx, 20, 23, 2.5, 6, '#a87c42');
            break;
          case 'sand_lizard':
            px(ctx, ox + 5, oy + 17 + hop * 0.5, 15, 4, '#c7984c');
            px(ctx, ox + 18, oy + 16, 4, 4, '#dbac60');
            px(ctx, ox + 2, oy + 18, 4, 2, '#a37838');
            break;
          case 'wild_boar':
            px(ctx, ox + 6, oy + 13 + hop, 15, 9, '#593b2a');
            px(ctx, ox + 19, oy + 15 + hop, 5, 5, '#452b1d');
            px(ctx, ox + 22, oy + 17 + hop, 3, 2, '#f5eedc');
            px(ctx, ox + 8, oy + 22, 2, 3, '#2e1d13');
            px(ctx, ox + 16, oy + 22, 2, 3, '#2e1d13');
            break;
          case 'wolf':
            px(ctx, ox + 6, oy + 13 + hop, 13, 8, '#7c8794');
            px(ctx, ox + 17, oy + 10 + hop, 6, 6, '#95a0ad');
            px(ctx, ox + 3, oy + 14 + hop, 4, 4, '#56606b');
            px(ctx, ox + 8, oy + 21, 2, 4, '#474f59');
            px(ctx, ox + 16, oy + 21, 2, 4, '#474f59');
            break;
          case 'honeybee':
            px(ctx, ox + 10, oy + 14 + hop, 8, 5, '#f5c82e');
            px(ctx, ox + 12, oy + 14 + hop, 2, 5, '#261d14');
            px(ctx, ox + 15, oy + 14 + hop, 2, 5, '#261d14');
            px(ctx, ox + 12, oy + (f === 0 ? 10 : 12) + hop, 5, 3, '#e8f7ff');
            break;
        }
        this.wildlifeCache.set(`${k}_${f}`, canvas);
      }
    }
  }
}
