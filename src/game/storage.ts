import { DEFAULT_UPGRADES, STAGES } from './config';
import { SaveData } from './types';

const STORAGE_KEY = 'timberline_plow_save_v1';

export function getDefaultSave(): SaveData {
  return {
    coins: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    currentStage: 0,
    unlockedStage: 0,
    muted: false,
    records: {},
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : 0,
      upgrades: {
        ...DEFAULT_UPGRADES,
        ...(parsed.upgrades ?? {}),
      },
      currentStage:
        typeof parsed.currentStage === 'number'
          ? Math.max(0, Math.min(STAGES.length - 1, Math.floor(parsed.currentStage)))
          : 0,
      unlockedStage:
        typeof parsed.unlockedStage === 'number'
          ? Math.max(0, Math.min(STAGES.length - 1, Math.floor(parsed.unlockedStage)))
          : 0,
      muted: Boolean(parsed.muted),
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
    };
  } catch {
    return getDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}
