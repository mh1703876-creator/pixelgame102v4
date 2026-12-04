import { GameState } from '../core/GameState';
import { BiomeId } from '../core/Types';
import { worldToChunkCoord } from '../utils/MathUtils';
import { WorldManager } from '../world/WorldManager';

export interface DebugActions {
  onAdvanceTime: () => void;
  onCycleWeather: () => void;
  onGrantSupplies: () => void;
  onWarpBiome: (biome: BiomeId) => void;
  onWarpVillage: () => void;
  onRegenSeed: () => void;
}

export class DebugOverlay {
  private el: HTMLElement;
  private statsEl: HTMLElement;
  public visible = false;
  public readonly enabled: boolean;

  constructor(root: HTMLElement, actions: DebugActions) {
    const queryDebug = typeof window !== 'undefined' && window.location.search.includes('debug=1');
    this.enabled = import.meta.env.DEV || queryDebug;

    this.el = document.createElement('div');
    this.el.className = 'pf-debug-overlay hidden';

    this.statsEl = document.createElement('pre');
    this.statsEl.className = 'pf-debug-stats';

    const btnBar = document.createElement('div');
    btnBar.className = 'pf-debug-btns';
    const addBtn = (label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', fn);
      btnBar.appendChild(b);
    };

    addBtn('+3h Time', actions.onAdvanceTime);
    addBtn('Weather', actions.onCycleWeather);
    addBtn('+Supplies', actions.onGrantSupplies);
    addBtn('Find Desert', () => actions.onWarpBiome('DESERT'));
    addBtn('Find Snow', () => actions.onWarpBiome('SNOW'));
    addBtn('Find Jungle', () => actions.onWarpBiome('JUNGLE'));
    addBtn('Find Swamp', () => actions.onWarpBiome('SWAMP'));
    addBtn('Find Savanna', () => actions.onWarpBiome('SAVANNA'));
    addBtn('Find Taiga', () => actions.onWarpBiome('TAIGA'));
    addBtn('Find Village', () => actions.onWarpVillage);
    addBtn('New Seed', actions.onRegenSeed);

    this.el.appendChild(this.statsEl);
    this.el.appendChild(btnBar);
    root.appendChild(this.el);

    if (this.enabled && typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.code === 'F3') {
          e.preventDefault();
          this.toggle();
        }
      });
    }
  }

  toggle(): void {
    if (!this.enabled) return;
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
  }

  update(
    fps: number,
    frameTimeMs: number,
    state: GameState,
    world: WorldManager,
    visibleChunks: number,
    particleCount: number,
    wildlifeCount: number,
    saveStatus: string
  ): void {
    if (!this.enabled || !this.visible) return;
    const p = state.player;
    const cx = worldToChunkCoord(p.wx);
    const cy = worldToChunkCoord(p.wy);
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const heapMb = mem ? `${Math.round(mem.usedJSHeapSize / 1048576)}MB` : 'n/a';

    this.statsEl.textContent = [
      `FPS: ${fps} (${frameTimeMs.toFixed(1)}ms) | Heap: ${heapMb}`,
      `Pos: (${p.wx.toFixed(2)}, ${p.wy.toFixed(2)}, z=${p.wz.toFixed(2)}) | Chunk: (${cx}, ${cy})`,
      `Chunks Active/Vis: ${world.chunks.size}/${visibleChunks} | Nodes: ${world.getTotalLoadedNodes()}`,
      `Wildlife: ${wildlifeCount} | Villagers: ${world.villagers.length} | Particles: ${particleCount}`,
      `Biome: ${p.currentBiome} | Weather: ${state.weather.state} | Water: ${p.waterDepth} | Raft: ${p.ridingRaft}`,
      `Season: ${state.season} | Preset: ${world.worldPreset} | Seed: ${state.seed} | Save: ${saveStatus}`,
    ].join('\n');
  }
}
