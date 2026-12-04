export interface Poolable {
  active: boolean;
}

export class ObjectPool<T extends Poolable> {
  public readonly items: T[];
  private cursor = 0;

  constructor(size: number, factory: () => T) {
    this.items = new Array<T>(size);
    for (let i = 0; i < size; i++) {
      this.items[i] = factory();
      this.items[i].active = false;
    }
  }

  acquire(): T | null {
    const len = this.items.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      const item = this.items[idx];
      if (!item.active) {
        item.active = true;
        this.cursor = (idx + 1) % len;
        return item;
      }
    }
    return null;
  }

  acquireOverwrite(): T {
    const acquired = this.acquire();
    if (acquired) return acquired;
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    item.active = true;
    return item;
  }

  releaseAll(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
    this.cursor = 0;
  }

  activeCount(): number {
    let count = 0;
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) count++;
    }
    return count;
  }
}
