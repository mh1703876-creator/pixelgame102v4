export interface SpatialEntry {
  uid: string;
  wx: number;
  wy: number;
}

export class SpatialGrid<T extends SpatialEntry> {
  private readonly cellSize: number;
  private cells = new Map<string, Map<string, T>>();
  private itemCells = new Map<string, string>();

  constructor(cellSize = 4) {
    this.cellSize = cellSize;
  }

  private cellKey(wx: number, wy: number): string {
    const cx = Math.floor(wx / this.cellSize);
    const cy = Math.floor(wy / this.cellSize);
    return `${cx},${cy}`;
  }

  insert(item: T): void {
    this.remove(item.uid);
    const key = this.cellKey(item.wx, item.wy);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = new Map();
      this.cells.set(key, bucket);
    }
    bucket.set(item.uid, item);
    this.itemCells.set(item.uid, key);
  }

  remove(uid: string): void {
    const prevKey = this.itemCells.get(uid);
    if (!prevKey) return;
    const bucket = this.cells.get(prevKey);
    if (bucket) {
      bucket.delete(uid);
      if (bucket.size === 0) {
        this.cells.delete(prevKey);
      }
    }
    this.itemCells.delete(uid);
  }

  queryRadius(wx: number, wy: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const minCx = Math.floor((wx - radius) / this.cellSize);
    const maxCx = Math.floor((wx + radius) / this.cellSize);
    const minCy = Math.floor((wy - radius) / this.cellSize);
    const maxCy = Math.floor((wy + radius) / this.cellSize);
    const rSq = radius * radius;

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(`${cx},${cy}`);
        if (!bucket) continue;
        for (const item of bucket.values()) {
          const dx = item.wx - wx;
          const dy = item.wy - wy;
          if (dx * dx + dy * dy <= rSq) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  clear(): void {
    this.cells.clear();
    this.itemCells.clear();
  }
}
