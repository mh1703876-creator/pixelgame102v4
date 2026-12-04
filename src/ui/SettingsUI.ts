import { GameSettings } from '../core/Types';
import { PWAInstallManager } from './PWAInstall';

export interface SettingsCallbacks {
  onChange: (settings: GameSettings) => void;
  onReplayTutorial: () => void;
  onClose: () => void;
}

export class SettingsUI {
  private modal: HTMLElement;
  private bodyEl: HTMLElement;
  private installContainer: HTMLElement;

  constructor(
    root: HTMLElement,
    private readonly pwa: PWAInstallManager,
    private readonly callbacks: SettingsCallbacks
  ) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';
    this.modal.innerHTML = `
      <div class="pf-panel-card">
        <div class="pf-panel-header">
          <h2>Settings & Accessibility</h2>
          <button type="button" class="pf-btn-close" aria-label="Close Settings">Close</button>
        </div>
        <div class="pf-settings-body" data-role="body"></div>
        <div class="pf-settings-footer" data-role="install"></div>
      </div>
    `;
    this.bodyEl = this.modal.querySelector('[data-role="body"]')!;
    this.installContainer = this.modal.querySelector('[data-role="install"]')!;

    this.modal.querySelector('.pf-btn-close')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    root.appendChild(this.modal);
  }

  open(settings: GameSettings): void {
    this.modal.classList.remove('hidden');
    this.render(settings);
  }

  close(): void {
    this.modal.classList.add('hidden');
    this.callbacks.onClose();
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  render(settings: GameSettings): void {
    if (!this.isOpen) return;
    this.bodyEl.innerHTML = '';

    this.addRange('Master Volume', settings.masterVolume, 0, 1, 0.05, (v) => {
      settings.masterVolume = v;
      this.callbacks.onChange(settings);
    });
    this.addRange('Sound Effects', settings.sfxVolume, 0, 1, 0.05, (v) => {
      settings.sfxVolume = v;
      this.callbacks.onChange(settings);
    });
    this.addRange('Ambient Weather', settings.ambientVolume, 0, 1, 0.05, (v) => {
      settings.ambientVolume = v;
      this.callbacks.onChange(settings);
    });
    this.addToggle('Mute Audio', settings.muted, (v) => {
      settings.muted = v;
      this.callbacks.onChange(settings);
    });
    this.addToggle('Haptic Feedback', settings.haptics, (v) => {
      settings.haptics = v;
      this.callbacks.onChange(settings);
    });
    this.addRange('UI Scale', settings.uiScale, 0.85, 1.25, 0.05, (v) => {
      settings.uiScale = v;
      this.callbacks.onChange(settings);
    });
    this.addRange('Joystick Sensitivity', settings.joystickSensitivity, 0.7, 1.5, 0.1, (v) => {
      settings.joystickSensitivity = v;
      this.callbacks.onChange(settings);
    });
    this.addRange('Touch Button Size', settings.buttonSize, 0.85, 1.25, 0.05, (v) => {
      settings.buttonSize = v;
      this.callbacks.onChange(settings);
    });
    this.addToggle('Reduced Motion', settings.reducedMotion, (v) => {
      settings.reducedMotion = v;
      this.callbacks.onChange(settings);
    });
    this.addToggle('High Contrast HUD', settings.highContrast, (v) => {
      settings.highContrast = v;
      this.callbacks.onChange(settings);
    });

    const zoomRow = document.createElement('div');
    zoomRow.className = 'pf-setting-row';
    const zoomLabel = document.createElement('span');
    zoomLabel.textContent = 'Camera Zoom View';
    const zoomBtns = document.createElement('div');
    zoomBtns.className = 'pf-detail-actions';
    const activePreset = settings.cameraZoomPreset ?? 'normal';
    for (const preset of ['close', 'normal', 'wide'] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = preset === activePreset ? 'pf-filter-chip active' : 'pf-filter-chip';
      b.textContent = preset[0].toUpperCase() + preset.slice(1);
      b.addEventListener('click', () => {
        settings.cameraZoomPreset = preset;
        this.callbacks.onChange(settings);
        this.render(settings);
      });
      zoomBtns.appendChild(b);
    }
    zoomRow.append(zoomLabel, zoomBtns);
    this.bodyEl.appendChild(zoomRow);

    const densityRow = document.createElement('div');
    densityRow.className = 'pf-setting-row';
    const densityLabel = document.createElement('span');
    densityLabel.textContent = 'Pixel Art Density';
    const densityBtns = document.createElement('div');
    densityBtns.className = 'pf-detail-actions';
    const activeDensity = settings.pixelDensity ?? 'ultra';
    for (const [mode, label] of [
      ['ultra', 'Ultra (2×)'],
      ['classic', 'Classic (1×)'],
    ] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = mode === activeDensity ? 'pf-filter-chip active' : 'pf-filter-chip';
      b.textContent = label;
      b.addEventListener('click', () => {
        settings.pixelDensity = mode;
        this.callbacks.onChange(settings);
        this.render(settings);
      });
      densityBtns.appendChild(b);
    }
    densityRow.append(densityLabel, densityBtns);
    this.bodyEl.appendChild(densityRow);

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'pf-btn-secondary';
    replayBtn.textContent = 'Replay Tutorial Guide';
    replayBtn.addEventListener('click', () => {
      this.callbacks.onReplayTutorial();
      this.close();
    });
    this.bodyEl.appendChild(replayBtn);

    this.installContainer.innerHTML = '';
    if (this.pwa.canPromptInstall) {
      const instBtn = document.createElement('button');
      instBtn.type = 'button';
      instBtn.className = 'pf-btn-primary';
      instBtn.textContent = this.pwa.isIOS ? 'Install on iPhone / iPad' : 'Install Offline App';
      instBtn.addEventListener('click', async () => {
        const res = await this.pwa.promptInstall();
        if (res === 'ios') {
          this.installContainer.innerHTML = `<div class="pf-ios-hint">Tap Safari's Share icon, then choose "Add to Home Screen".</div>`;
        }
      });
      this.installContainer.appendChild(instBtn);
    }
  }

  private addRange(
    label: string,
    val: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void
  ): void {
    const row = document.createElement('label');
    row.className = 'pf-setting-row';
    const text = document.createElement('span');
    text.textContent = `${label} (${Math.round(val * 100)}%)`;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(val);
    input.addEventListener('input', () => {
      const next = Number(input.value);
      text.textContent = `${label} (${Math.round(next * 100)}%)`;
      onChange(next);
    });
    row.appendChild(text);
    row.appendChild(input);
    this.bodyEl.appendChild(row);
  }

  private addToggle(label: string, checked: boolean, onChange: (v: boolean) => void): void {
    const row = document.createElement('label');
    row.className = 'pf-setting-row';
    const text = document.createElement('span');
    text.textContent = label;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    row.appendChild(text);
    row.appendChild(input);
    this.bodyEl.appendChild(row);
  }
}
