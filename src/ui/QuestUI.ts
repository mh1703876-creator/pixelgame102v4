import { BIOME_DEFINITIONS } from '../config/biomes';
import { ITEM_DEFINITIONS } from '../config/items';
import { SKILL_LABELS, xpForNextSkillLevel } from '../config/progression';
import { BiomeId, ItemId, PlayerState, ProgressionState, QuestDefinition, SkillId } from '../core/Types';
import { NODE_SPECS } from '../entities/ResourceNode';

type JournalTab = 'quests' | 'skills' | 'encyclopedia' | 'biomes';

const ALL_BIOMES: BiomeId[] = ['NORMAL', 'JUNGLE', 'DESERT', 'SNOW', 'SWAMP', 'SAVANNA', 'TAIGA'];
const FISH_CATALOG: ItemId[] = ['raw_trout', 'raw_perch', 'raw_piranha', 'golden_koi'];

export class QuestUI {
  private modal: HTMLElement;
  private listEl: HTMLElement;
  private activeTab: JournalTab = 'quests';

  private lastQuests: QuestDefinition[] = [];
  private lastPlayer: PlayerState | null = null;
  private lastProg: ProgressionState | null = null;

  constructor(root: HTMLElement, private readonly onClose: () => void) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card pf-panel-wide">
        <div class="pf-panel-header">
          <h2>Frontier Journal & Skills</h2>
          <button type="button" class="pf-btn-close" aria-label="Close Journal">Close</button>
        </div>
        <div class="pf-tabs" data-role="jtabs">
          <button type="button" class="pf-tab active" data-jtab="quests">Quests</button>
          <button type="button" class="pf-tab" data-jtab="skills">Skills</button>
          <button type="button" class="pf-tab" data-jtab="encyclopedia">Flora & Fish</button>
          <button type="button" class="pf-tab" data-jtab="biomes">Biomes</button>
        </div>
        <div class="pf-quest-list" data-role="list"></div>
      </div>
    `;
    this.listEl = this.modal.querySelector('[data-role="list"]')!;
    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.modal.querySelectorAll<HTMLButtonElement>('[data-jtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = (btn.dataset.jtab as JournalTab) ?? 'quests';
        this.modal.querySelectorAll('[data-jtab]').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderCurrent();
      });
    });

    root.appendChild(this.modal);
  }

  open(quests: QuestDefinition[], player?: PlayerState, progression?: ProgressionState): void {
    this.lastQuests = quests;
    if (player) this.lastPlayer = player;
    if (progression) this.lastProg = progression;
    this.modal.classList.remove('hidden');
    this.renderCurrent();
  }

  close(): void {
    this.modal.classList.add('hidden');
    this.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  render(quests: QuestDefinition[]): void {
    this.lastQuests = quests;
    if (!this.isOpen) return;
    this.renderCurrent();
  }

  private renderCurrent(): void {
    if (!this.isOpen) return;
    this.listEl.innerHTML = '';

    if (this.activeTab === 'quests') {
      for (const q of this.lastQuests) {
        const card = document.createElement('div');
        card.className = `pf-quest-card ${q.completed ? 'completed' : ''}`;
        const catLabel = q.category === 'main' ? 'Main Story' : q.category === 'side' ? 'Side Expedition' : 'Repeatable';
        const statusText = q.completed ? 'Completed' : `+${q.xpReward} XP`;

        const objsHtml = q.objectives
          .map(
            (o) => `
            <div class="pf-quest-obj ${o.completed ? 'done' : ''}">
              <span>${o.description}</span>
              <span class="tabular-nums">${o.current} / ${o.target}</span>
            </div>`
          )
          .join('');

        card.innerHTML = `
          <div class="pf-quest-meta">
            <span>${catLabel}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">${statusText}</span>
          </div>
          <div class="pf-quest-title">${q.title}</div>
          <div class="pf-quest-desc">${q.description}</div>
          <div class="pf-quest-objs">${objsHtml}</div>
        `;
        this.listEl.appendChild(card);
      }
      return;
    }

    if (this.activeTab === 'skills') {
      const skills = this.lastPlayer?.skills;
      for (const skillId of Object.keys(SKILL_LABELS) as SkillId[]) {
        const meta = SKILL_LABELS[skillId];
        const entry = skills?.[skillId] ?? { level: 1, xp: 0 };
        const nextXp = xpForNextSkillLevel(entry.level);
        const pct = Math.min(100, Math.round((entry.xp / nextXp) * 100));
        const card = document.createElement('div');
        card.className = 'pf-quest-card';
        card.innerHTML = `
          <div class="pf-quest-meta">
            <span>Skill Lv ${entry.level}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">${entry.xp} / ${nextXp} XP</span>
          </div>
          <div class="pf-quest-title">${meta.name}</div>
          <div class="pf-quest-desc">${meta.perk}</div>
          <div class="pf-bar-track"><div class="pf-bar-fill pf-bar-sleep" style="width:${pct}%"></div></div>
        `;
        this.listEl.appendChild(card);
      }
      return;
    }

    if (this.activeTab === 'encyclopedia') {
      const caught = new Set(this.lastPlayer?.discoveredFish ?? []);
      const flora = new Set(this.lastPlayer?.discoveredFlora ?? []);

      const fishHeader = document.createElement('div');
      fishHeader.className = 'pf-section-sub';
      fishHeader.textContent = `River & Lagoon Fish (${caught.size}/${FISH_CATALOG.length})`;
      this.listEl.appendChild(fishHeader);

      for (const fid of FISH_CATALOG) {
        const def = ITEM_DEFINITIONS[fid];
        const ok = caught.has(fid);
        const card = document.createElement('div');
        card.className = `pf-quest-card ${ok ? 'completed' : ''}`;
        card.innerHTML = `
          <div class="pf-quest-title">${ok ? def.name : 'Uncharted Fish'}</div>
          <div class="pf-quest-desc">${ok ? def.description : 'Cast a Fishing Rod in rivers or jungle lagoons to log this catch.'}</div>
        `;
        this.listEl.appendChild(card);
      }

      const allFloraKeys = Object.keys(NODE_SPECS);
      const floraHeader = document.createElement('div');
      floraHeader.className = 'pf-section-sub';
      floraHeader.textContent = `Trees, Flora & Mineral Nodes (${flora.size}/${allFloraKeys.length})`;
      this.listEl.appendChild(floraHeader);

      for (const nk of allFloraKeys) {
        const spec = NODE_SPECS[nk as keyof typeof NODE_SPECS];
        const ok = flora.has(nk);
        const card = document.createElement('div');
        card.className = `pf-quest-card ${ok ? 'completed' : ''}`;
        card.innerHTML = `
          <div class="pf-quest-meta"><span>${ok ? 'Logged' : 'Undiscovered'}</span></div>
          <div class="pf-quest-title">${ok ? spec.name : '???'}</div>
        `;
        this.listEl.appendChild(card);
      }
      return;
    }

    if (this.activeTab === 'biomes') {
      const found = new Set(this.lastProg?.discoveredBiomes ?? ['NORMAL']);
      for (const bId of ALL_BIOMES) {
        const b = BIOME_DEFINITIONS[bId];
        const ok = found.has(bId);
        const card = document.createElement('div');
        card.className = `pf-quest-card ${ok ? 'completed' : ''}`;
        card.innerHTML = `
          <div class="pf-quest-meta">
            <span>${ok ? 'Discovered' : 'Uncharted'}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">Temp ${b.ambientTemp > 0 ? `+${b.ambientTemp}` : b.ambientTemp}</span>
          </div>
          <div class="pf-quest-title">${ok ? b.name : 'Uncharted Region'}</div>
          <div class="pf-quest-desc">${ok ? b.description : 'Explore further across the frontier to chart this biome.'}</div>
        `;
        this.listEl.appendChild(card);
      }
    }
  }
}
