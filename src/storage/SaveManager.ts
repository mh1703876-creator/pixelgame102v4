import { SAVE_SLOTS_COUNT } from '../config/constants';
import { GameSaveData, GameSettings, SaveSlotMeta } from '../core/Types';
import { createDefaultSettings, migrateSaveData } from './SaveMigration';
import { createDefaultBackend, StorageBackend } from './WorldPersistence';

const KEY_PRIMARY = 'pixel_frontier_save_primary';
const KEY_BACKUP = 'pixel_frontier_save_backup';
const KEY_SETTINGS = 'pixel_frontier_settings';
const KEY_ACTIVE_SLOT = 'pixel_frontier_active_slot';

function slotKey(idx: number): string {
  return idx === 0 ? KEY_PRIMARY : `pixel_frontier_save_slot_${idx}`;
}

function slotBackupKey(idx: number): string {
  return idx === 0 ? KEY_BACKUP : `pixel_frontier_save_slot_${idx}_bak`;
}

export class SaveManager {
  public lastSaveStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
  public lastErrorMessage: string | null = null;
  public activeSlotIndex = 0;

  constructor(private readonly backend: StorageBackend = createDefaultBackend()) {}

  async initActiveSlot(): Promise<number> {
    try {
      const raw = await this.backend.get(KEY_ACTIVE_SLOT);
      if (raw !== null) {
        const parsed = parseInt(raw, 10);
        if (Number.isInteger(parsed) && parsed >= 0 && parsed < SAVE_SLOTS_COUNT) {
          this.activeSlotIndex = parsed;
        }
      }
    } catch {
      // ignore
    }
    return this.activeSlotIndex;
  }

  async setActiveSlot(slotIndex: number): Promise<void> {
    const idx = Math.max(0, Math.min(SAVE_SLOTS_COUNT - 1, Math.floor(slotIndex)));
    this.activeSlotIndex = idx;
    try {
      await this.backend.set(KEY_ACTIVE_SLOT, String(idx));
    } catch {
      // ignore
    }
  }

  async saveGame(data: GameSaveData): Promise<{ ok: boolean; error?: string }> {
    return this.saveToSlot(this.activeSlotIndex, data);
  }

  async saveToSlot(slotIndex: number, data: GameSaveData): Promise<{ ok: boolean; error?: string }> {
    const idx = Math.max(0, Math.min(SAVE_SLOTS_COUNT - 1, Math.floor(slotIndex)));
    this.lastSaveStatus = 'saving';
    this.lastErrorMessage = null;
    try {
      await this.setActiveSlot(idx);
      const json = JSON.stringify(data);
      const existing = await this.backend.get(slotKey(idx));
      if (existing) {
        await this.backend.set(slotBackupKey(idx), existing);
      }
      await this.backend.set(slotKey(idx), json);
      await this.backend.set(KEY_SETTINGS, JSON.stringify(data.settings));
      this.lastSaveStatus = 'saved';
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Storage quota or write error';
      this.lastSaveStatus = 'error';
      this.lastErrorMessage = message;
      return { ok: false, error: message };
    }
  }

  async loadGame(): Promise<{ data: GameSaveData | null; recoveredFromBackup: boolean }> {
    const res = await this.loadFromSlot(this.activeSlotIndex);
    if (res.data) return res;
    for (let i = 0; i < SAVE_SLOTS_COUNT; i++) {
      if (i === this.activeSlotIndex) continue;
      const alt = await this.loadFromSlot(i);
      if (alt.data) {
        await this.setActiveSlot(i);
        return alt;
      }
    }
    return { data: null, recoveredFromBackup: false };
  }

  async loadFromSlot(slotIndex: number): Promise<{ data: GameSaveData | null; recoveredFromBackup: boolean }> {
    const idx = Math.max(0, Math.min(SAVE_SLOTS_COUNT - 1, Math.floor(slotIndex)));
    try {
      const rawPrimary = await this.backend.get(slotKey(idx));
      if (rawPrimary) {
        try {
          const migrated = migrateSaveData(JSON.parse(rawPrimary) as unknown);
          if (migrated) return { data: migrated, recoveredFromBackup: false };
        } catch {
          // Primary corrupted — fall through to backup recovery
        }
      }

      const rawBackup = await this.backend.get(slotBackupKey(idx));
      if (rawBackup) {
        try {
          const migrated = migrateSaveData(JSON.parse(rawBackup) as unknown);
          if (migrated) return { data: migrated, recoveredFromBackup: true };
        } catch {
          // Backup also corrupted
        }
      }
    } catch {
      // Storage inaccessible
    }
    return { data: null, recoveredFromBackup: false };
  }

  async listSaveSlots(): Promise<SaveSlotMeta[]> {
    const out: SaveSlotMeta[] = [];
    for (let i = 0; i < SAVE_SLOTS_COUNT; i++) {
      const { data } = await this.loadFromSlot(i);
      if (data) {
        out.push({
          slotIndex: i,
          exists: true,
          savedAt: data.savedAt,
          dayCount: data.dayCount,
          seed: data.seed,
          biome: data.player.currentBiome,
          level: data.player.level,
          characterName: data.player.appearance?.presetName || 'Frontier Explorer',
        });
      } else {
        out.push({
          slotIndex: i,
          exists: false,
          savedAt: 0,
          dayCount: 0,
          seed: 0,
          biome: 'NORMAL',
          level: 1,
          characterName: 'Empty Slot',
        });
      }
    }
    return out;
  }

  async deleteSlot(slotIndex: number): Promise<void> {
    const idx = Math.max(0, Math.min(SAVE_SLOTS_COUNT - 1, Math.floor(slotIndex)));
    await this.backend.remove(slotKey(idx));
    await this.backend.remove(slotBackupKey(idx));
  }

  async exportSlotJson(slotIndex: number): Promise<string | null> {
    const { data } = await this.loadFromSlot(slotIndex);
    if (!data) return null;
    return JSON.stringify(data, null, 2);
  }

  async importSlotJson(slotIndex: number, rawJson: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      const migrated = migrateSaveData(parsed);
      if (!migrated) {
        return { ok: false, error: 'Unrecognized Pixel Frontier save file format.' };
      }
      await this.saveToSlot(slotIndex, migrated);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid JSON syntax in backup.' };
    }
  }

  async hasSavedGame(): Promise<boolean> {
    const slots = await this.listSaveSlots();
    return slots.some((s) => s.exists);
  }

  async clearSave(): Promise<void> {
    for (let i = 0; i < SAVE_SLOTS_COUNT; i++) {
      await this.deleteSlot(i);
    }
  }

  async loadSettings(): Promise<GameSettings> {
    try {
      const raw = await this.backend.get(KEY_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        return { ...createDefaultSettings(), ...parsed };
      }
    } catch {
      // ignore
    }
    return createDefaultSettings();
  }

  async saveSettings(settings: GameSettings): Promise<void> {
    try {
      await this.backend.set(KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }
}
