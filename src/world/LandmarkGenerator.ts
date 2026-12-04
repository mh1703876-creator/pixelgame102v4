import { CHUNK_SIZE } from '../config/constants';
import { BiomeId, LandmarkData, LandmarkKind } from '../core/Types';
import { hashFloat } from '../utils/Hash';

const LANDMARK_NAMES: Record<LandmarkKind, string[]> = {
  abandoned_camp: ['Old Ranger Camp', 'Ashen Outpost', 'Drifter Firepit'],
  ancient_ruins: ['Mossy Monolith', 'Sunstone Ruins', 'Forgotten Shrine'],
  treasure_cache: ['Buried Supply Crate', 'Frontier Stash', 'Pioneer Strongbox'],
  crystal_formation: ['Glacial Spire', 'Frostheart Cluster', 'Prism Ridge'],
  standing_stones: ['Wayfarer Stones', 'Horizon Circle', 'Boundary Pillars'],
  sakura_shrine: ['Blossom Torii', 'Petal Sanctuary', 'Spring Shrine'],
  mossy_fountain: ['Canopy Spring', 'Ancient Basin', 'Jade Fountain'],
};

export class LandmarkGenerator {
  constructor(private readonly seed: number) {}

  tryGenerateLandmark(
    cx: number,
    cy: number,
    biome: BiomeId,
    isWalkableTile: (lx: number, ly: number) => boolean
  ): LandmarkData | undefined {
    if (cx === 0 && cy === 0) return undefined;

    const roll = hashFloat(this.seed, cx, cy, 901);
    if (roll > 0.16) return undefined;

    const lx = 4 + Math.floor(hashFloat(this.seed, cx, cy, 902) * (CHUNK_SIZE - 8));
    const ly = 4 + Math.floor(hashFloat(this.seed, cx, cy, 903) * (CHUNK_SIZE - 8));

    if (!isWalkableTile(lx, ly)) return undefined;

    const kindRoll = hashFloat(this.seed, cx, cy, 904);
    let kind: LandmarkKind;
    if (biome === 'SNOW' && kindRoll < 0.45) {
      kind = 'crystal_formation';
    } else if (biome === 'DESERT' && kindRoll < 0.45) {
      kind = 'ancient_ruins';
    } else if (biome === 'JUNGLE' && kindRoll < 0.42) {
      kind = 'mossy_fountain';
    } else if ((biome === 'NORMAL' || biome === 'TAIGA') && kindRoll < 0.25) {
      kind = 'sakura_shrine';
    } else if (kindRoll < 0.45) {
      kind = 'abandoned_camp';
    } else if (kindRoll < 0.68) {
      kind = 'ancient_ruins';
    } else if (kindRoll < 0.85) {
      kind = 'treasure_cache';
    } else {
      kind = 'standing_stones';
    }

    const names = LANDMARK_NAMES[kind];
    const nameIdx = Math.floor(hashFloat(this.seed, cx, cy, 905) * names.length);

    const wx = cx * CHUNK_SIZE + lx;
    const wy = cy * CHUNK_SIZE + ly;

    return {
      uid: `lm_${cx}_${cy}`,
      kind,
      name: names[nameIdx],
      wx,
      wy,
      chunkX: cx,
      chunkY: cy,
      discovered: false,
      looted: false,
    };
  }
}
