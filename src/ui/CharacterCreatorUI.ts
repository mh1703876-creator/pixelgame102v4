import { CharacterAppearance, EquipmentState, FacingDirection } from '../core/Types';
import {
  CHARACTER_PRESETS,
  EYE_COLORS,
  HAIR_COLORS,
  HAIRSTYLE_NAMES,
  OUTFIT_COLORS,
  SKIN_TONES,
} from '../entities/Player';
import { PixelSpriteAtlas } from '../render/PixelSpriteAtlas';

const ROTATE_DIRS: FacingDirection[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

export class CharacterCreatorUI {
  private modal: HTMLElement | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private animId = 0;
  private draft: CharacterAppearance = { ...CHARACTER_PRESETS[0] };
  private equipment: EquipmentState | undefined;
  private facingIdx = 0;
  private animTime = 0;
  private onSave: ((appearance: CharacterAppearance) => void) | null = null;
  private onClose: (() => void) | null = null;

  get isOpen(): boolean {
    return this.modal !== null;
  }

  open(
    current: CharacterAppearance,
    equipment: EquipmentState | undefined,
    atlas: PixelSpriteAtlas,
    onSave: (appearance: CharacterAppearance) => void,
    onClose?: () => void
  ): void {
    this.close();
    this.draft = { ...current };
    this.equipment = equipment;
    this.onSave = onSave;
    this.onClose = onClose ?? null;
    this.facingIdx = 0;

    const backdrop = document.createElement('div');
    backdrop.className = 'pf-modal-backdrop';
    backdrop.id = 'pf-wardrobe-modal';
    backdrop.innerHTML = `
      <div class="pf-panel pf-panel-wide" role="dialog" aria-label="Character Appearance Customizer">
        <div class="pf-panel-header">
          <div>
            <h2>Explorer Style & Wardrobe</h2>
            <p class="pf-panel-sub">Customize hair, eyes, skin, and outfit palette offline anytime</p>
          </div>
          <button type="button" class="pf-btn pf-btn-ghost" data-action="close">Close</button>
        </div>

        <div class="pf-creator-layout">
          <div class="pf-creator-preview-col">
            <div class="pf-creator-stage">
              <canvas width="144" height="144" class="pf-creator-canvas"></canvas>
            </div>
            <div class="pf-creator-rot-row">
              <button type="button" class="pf-btn pf-btn-sm" data-action="rot-left">Rotate ◀</button>
              <button type="button" class="pf-btn pf-btn-sm" data-action="rot-right">▶ Rotate</button>
            </div>
            <div class="pf-creator-presets">
              <div class="pf-section-label">Starter Presets</div>
              <div class="pf-preset-grid" id="pf-preset-grid"></div>
            </div>
            <div class="pf-creator-blueprint">
              <div class="pf-section-label">Offline Style Code</div>
              <div class="pf-blueprint-row">
                <input type="text" class="pf-input" id="pf-blueprint-code" aria-label="Character Blueprint Code" />
                <button type="button" class="pf-btn pf-btn-sm" data-action="apply-code">Apply</button>
              </div>
            </div>
          </div>

          <div class="pf-creator-controls-col" id="pf-creator-controls"></div>
        </div>

        <div class="pf-panel-footer">
          <button type="button" class="pf-btn pf-btn-ghost" data-action="randomize">Randomize Look</button>
          <button type="button" class="pf-btn pf-btn-primary" data-action="save">Save Appearance</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    this.modal = backdrop;
    this.previewCanvas = backdrop.querySelector('.pf-creator-canvas');

    this.renderPresets();
    this.renderControls();
    this.syncBlueprintInput();

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.close();
        return;
      }
      const btn = (e.target as HTMLElement).closest('button[data-action]') as HTMLButtonElement | null;
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close') {
        this.close();
      } else if (action === 'rot-left') {
        this.facingIdx = (this.facingIdx + ROTATE_DIRS.length - 1) % ROTATE_DIRS.length;
      } else if (action === 'rot-right') {
        this.facingIdx = (this.facingIdx + 1) % ROTATE_DIRS.length;
      } else if (action === 'randomize') {
        this.randomizeDraft();
      } else if (action === 'apply-code') {
        this.applyBlueprintCode();
      } else if (action === 'save') {
        this.onSave?.({ ...this.draft });
        this.close();
      }
    });

    const tick = () => {
      if (!this.modal || !this.previewCanvas) return;
      this.animTime += 1 / 60;
      const ctx = this.previewCanvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, this.previewCanvas.width, this.previewCanvas.height);
        atlas.drawPlayer(
          ctx,
          72,
          108,
          3.4,
          ROTATE_DIRS[this.facingIdx],
          'walk',
          this.animTime,
          'none',
          { x: 0, y: 2 },
          this.draft,
          this.equipment,
          false,
          false
        );
      }
      this.animId = requestAnimationFrame(tick);
    };
    this.animId = requestAnimationFrame(tick);
  }

  private renderPresets(): void {
    const grid = this.modal?.querySelector('#pf-preset-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const preset of CHARACTER_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-btn pf-btn-sm';
      btn.textContent = preset.presetName ?? 'Preset';
      btn.addEventListener('click', () => {
        this.draft = { ...preset };
        this.renderControls();
        this.syncBlueprintInput();
      });
      grid.appendChild(btn);
    }
  }

  private renderControls(): void {
    const root = this.modal?.querySelector('#pf-creator-controls');
    if (!root) return;
    root.innerHTML = '';

    // 1. Hair Style Carousel
    const hairRow = document.createElement('div');
    hairRow.className = 'pf-control-block';
    hairRow.innerHTML = `<div class="pf-section-label">Hairstyle (${this.draft.hairStyle + 1}/${HAIRSTYLE_NAMES.length}): ${HAIRSTYLE_NAMES[this.draft.hairStyle]}</div>`;
    const hairNav = document.createElement('div');
    hairNav.className = 'pf-row-gap';
    const prevHair = document.createElement('button');
    prevHair.type = 'button';
    prevHair.className = 'pf-btn pf-btn-sm';
    prevHair.textContent = 'Prev Hair';
    prevHair.onclick = () => {
      this.draft.hairStyle = (this.draft.hairStyle + HAIRSTYLE_NAMES.length - 1) % HAIRSTYLE_NAMES.length;
      this.renderControls();
      this.syncBlueprintInput();
    };
    const nextHair = document.createElement('button');
    nextHair.type = 'button';
    nextHair.className = 'pf-btn pf-btn-sm';
    nextHair.textContent = 'Next Hair';
    nextHair.onclick = () => {
      this.draft.hairStyle = (this.draft.hairStyle + 1) % HAIRSTYLE_NAMES.length;
      this.renderControls();
      this.syncBlueprintInput();
    };
    hairNav.append(prevHair, nextHair);
    hairRow.appendChild(hairNav);
    root.appendChild(hairRow);

    // 2. Hair Color
    root.appendChild(
      this.buildSwatches('Hair Color', HAIR_COLORS, this.draft.hairColor, (hex) => {
        this.draft.hairColor = hex;
        this.syncBlueprintInput();
      })
    );

    // 3. Skin Tone
    root.appendChild(
      this.buildSwatches('Skin Tone', SKIN_TONES, this.draft.skinTone, (hex) => {
        this.draft.skinTone = hex;
        this.syncBlueprintInput();
      })
    );

    // 4. Eyes Style + Color
    const eyeStyleBlock = document.createElement('div');
    eyeStyleBlock.className = 'pf-control-block';
    eyeStyleBlock.innerHTML = '<div class="pf-section-label">Eye Expression</div>';
    const eyeBtns = document.createElement('div');
    eyeBtns.className = 'pf-row-gap';
    for (const style of ['round', 'bright', 'calm'] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pf-btn pf-btn-sm ${this.draft.eyeStyle === style ? 'pf-btn-primary' : ''}`;
      b.textContent = style[0].toUpperCase() + style.slice(1);
      b.onclick = () => {
        this.draft.eyeStyle = style;
        this.renderControls();
        this.syncBlueprintInput();
      };
      eyeBtns.appendChild(b);
    }
    eyeStyleBlock.appendChild(eyeBtns);
    root.appendChild(eyeStyleBlock);

    root.appendChild(
      this.buildSwatches('Eye Color', EYE_COLORS, this.draft.eyeColor, (hex) => {
        this.draft.eyeColor = hex;
        this.syncBlueprintInput();
      })
    );

    // 5. Facial Detail
    const faceBlock = document.createElement('div');
    faceBlock.className = 'pf-control-block';
    faceBlock.innerHTML = '<div class="pf-section-label">Facial Detail</div>';
    const faceBtns = document.createElement('div');
    faceBtns.className = 'pf-row-gap';
    const faces: { id: CharacterAppearance['facialStyle']; label: string }[] = [
      { id: 'none', label: 'Clean' },
      { id: 'blush', label: 'Blush' },
      { id: 'freckles', label: 'Freckles' },
      { id: 'beard', label: 'Beard' },
      { id: 'glasses', label: 'Glasses' },
    ];
    for (const f of faces) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pf-btn pf-btn-sm ${this.draft.facialStyle === f.id ? 'pf-btn-primary' : ''}`;
      b.textContent = f.label;
      b.onclick = () => {
        this.draft.facialStyle = f.id;
        this.renderControls();
        this.syncBlueprintInput();
      };
      faceBtns.appendChild(b);
    }
    faceBlock.appendChild(faceBtns);
    root.appendChild(faceBlock);

    // 6. Outfit & Accent Colors
    root.appendChild(
      this.buildSwatches('Base Tunic Color', OUTFIT_COLORS, this.draft.outfitColor, (hex) => {
        this.draft.outfitColor = hex;
        this.syncBlueprintInput();
      })
    );
    root.appendChild(
      this.buildSwatches('Trim & Scarf Accent', OUTFIT_COLORS, this.draft.accentColor, (hex) => {
        this.draft.accentColor = hex;
        this.syncBlueprintInput();
      })
    );
  }

  private buildSwatches(
    label: string,
    colors: string[],
    selected: string,
    onPick: (hex: string) => void
  ): HTMLElement {
    const block = document.createElement('div');
    block.className = 'pf-control-block';
    block.innerHTML = `<div class="pf-section-label">${label}</div>`;
    const grid = document.createElement('div');
    grid.className = 'pf-swatch-row';
    for (const hex of colors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pf-swatch ${selected.toLowerCase() === hex.toLowerCase() ? 'active' : ''}`;
      btn.style.background = hex;
      btn.title = hex;
      btn.onclick = () => {
        onPick(hex);
        this.renderControls();
      };
      grid.appendChild(btn);
    }
    block.appendChild(grid);
    return block;
  }

  private randomizeDraft(): void {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    this.draft = {
      skinTone: pick(SKIN_TONES),
      eyeColor: pick(EYE_COLORS),
      eyeStyle: pick(['round', 'bright', 'calm']),
      hairStyle: Math.floor(Math.random() * HAIRSTYLE_NAMES.length),
      hairColor: pick(HAIR_COLORS),
      facialStyle: pick(['none', 'blush', 'freckles', 'beard', 'glasses']),
      outfitColor: pick(OUTFIT_COLORS),
      accentColor: pick(OUTFIT_COLORS),
      presetName: 'Custom Explorer',
    };
    this.renderControls();
    this.syncBlueprintInput();
  }

  private syncBlueprintInput(): void {
    const input = this.modal?.querySelector('#pf-blueprint-code') as HTMLInputElement | null;
    if (!input) return;
    try {
      input.value = btoa(JSON.stringify(this.draft));
    } catch {
      input.value = '';
    }
  }

  private applyBlueprintCode(): void {
    const input = this.modal?.querySelector('#pf-blueprint-code') as HTMLInputElement | null;
    if (!input || !input.value.trim()) return;
    try {
      const parsed = JSON.parse(atob(input.value.trim())) as Partial<CharacterAppearance>;
      if (parsed && typeof parsed.skinTone === 'string' && typeof parsed.hairStyle === 'number') {
        this.draft = {
          ...this.draft,
          ...parsed,
          hairStyle: Math.max(0, Math.min(HAIRSTYLE_NAMES.length - 1, Math.floor(parsed.hairStyle))),
        };
        this.renderControls();
      }
    } catch {
      input.value = 'Invalid code';
    }
  }

  close(): void {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = 0;
    }
    if (this.modal) {
      this.modal.remove();
      this.modal = null;
      this.previewCanvas = null;
      this.onClose?.();
    }
  }
}
