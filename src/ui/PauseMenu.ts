export interface PauseCallbacks {
  onResume: () => void;
  onInventory: () => void;
  onWardrobe: () => void;
  onQuests: () => void;
  onMap: () => void;
  onSettings: () => void;
  onManageSaves: () => void;
  onSave: () => void;
  onMainMenu: () => void;
}

export class PauseMenu {
  private modal: HTMLElement;

  constructor(root: HTMLElement, callbacks: PauseCallbacks) {
    this.modal = document.createElement('div');
    this.modal.className = 'pf-drawer hidden';

    const card = document.createElement('div');
    card.className = 'pf-panel-card pf-pause-card';
    card.innerHTML = `<div class="pf-panel-header"><h2>Game Paused</h2></div>`;

    const stack = document.createElement('div');
    stack.className = 'pf-pause-stack';

    const items: { label: string; primary?: boolean; action: () => void }[] = [
      { label: 'Resume Adventure', primary: true, action: callbacks.onResume },
      { label: 'Backpack & Gear', action: callbacks.onInventory },
      { label: 'Explorer Wardrobe', action: callbacks.onWardrobe },
      { label: 'Quests & Skills', action: callbacks.onQuests },
      { label: 'Frontier Map', action: callbacks.onMap },
      { label: 'Settings', action: callbacks.onSettings },
      { label: 'Offline Save Slots', action: callbacks.onManageSaves },
      { label: 'Quick Save', action: callbacks.onSave },
      { label: 'Main Menu', action: callbacks.onMainMenu },
    ];

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.primary ? 'pf-btn-primary' : 'pf-btn-secondary';
      btn.textContent = item.label;
      btn.addEventListener('click', item.action);
      stack.appendChild(btn);
    }

    card.appendChild(stack);
    this.modal.appendChild(card);
    root.appendChild(this.modal);
  }

  open(): void {
    this.modal.classList.remove('hidden');
  }

  close(): void {
    this.modal.classList.add('hidden');
  }

  get isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }
}
