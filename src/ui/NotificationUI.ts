import { NotificationKind, NotificationMessage } from '../core/Types';

export class NotificationUI {
  private container: HTMLElement;
  private items: NotificationMessage[] = [];
  private counter = 0;

  constructor(root: HTMLElement) {
    this.container = document.createElement('div');
    this.container.className = 'pf-notifications';
    this.container.setAttribute('aria-live', 'polite');
    root.appendChild(this.container);
  }

  push(kind: NotificationKind, title: string, subtitle?: string, durationMs = 3200): void {
    // Coalesce identical recent messages
    const existing = this.items.find((n) => n.title === title && Date.now() - n.createdAt < 900);
    if (existing) return;

    const msg: NotificationMessage = {
      id: `notif_${++this.counter}`,
      kind,
      title,
      subtitle,
      createdAt: Date.now(),
      durationMs,
    };
    this.items.push(msg);
    if (this.items.length > 4) {
      this.items.shift();
    }
    this.render();
  }

  update(): void {
    const now = Date.now();
    const before = this.items.length;
    this.items = this.items.filter((m) => now - m.createdAt < m.durationMs);
    if (this.items.length !== before) {
      this.render();
    }
  }

  clear(): void {
    this.items = [];
    this.render();
  }

  private render(): void {
    this.container.innerHTML = '';
    for (const item of this.items) {
      const el = document.createElement('div');
      el.className = `pf-toast pf-toast--${item.kind}`;
      const titleEl = document.createElement('div');
      titleEl.className = 'pf-toast-title';
      titleEl.textContent = item.title;
      el.appendChild(titleEl);
      if (item.subtitle) {
        const subEl = document.createElement('div');
        subEl.className = 'pf-toast-sub';
        subEl.textContent = item.subtitle;
        el.appendChild(subEl);
      }
      this.container.appendChild(el);
    }
  }
}
