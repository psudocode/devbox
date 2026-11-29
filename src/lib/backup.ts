import { THEME_STORAGE_KEY, parseThemePreference, type KeyValueStorage, type ThemePreference } from "./theme";
import { FAVORITES_KEY, parseIdList } from "./userLists";

/** Everything DevBox keeps in localStorage starts with this prefix. */
export const STORAGE_NAMESPACE = "devbox:";
export const BACKUP_FORMAT = "devbox-backup";
export const BACKUP_VERSION = 1;

/** The slice of `Storage` needed to enumerate and delete our keys. */
export interface EnumerableStorage extends KeyValueStorage {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}

/** Portable snapshot of the user's settings. Tool inputs are deliberately excluded (they may hold secrets). */
export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  favorites: string[];
  theme: ThemePreference;
}

function readJson(storage: KeyValueStorage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function createBackup(storage: KeyValueStorage, now: Date = new Date()): Backup {
  let theme: unknown;
  try {
    theme = storage.getItem(THEME_STORAGE_KEY);
  } catch {
    theme = undefined;
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    favorites: parseIdList(readJson(storage, FAVORITES_KEY)),
    theme: parseThemePreference(theme),
  };
}

export type ParseBackupResult = { ok: true; backup: Backup } | { ok: false; error: string };

/** Validate untrusted text from a file. Never throws. */
export function parseBackup(text: string): ParseBackupResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (typeof data !== "object" || data === null || (data as { format?: unknown }).format !== BACKUP_FORMAT) {
    return { ok: false, error: "This is not a DevBox backup file." };
  }
  const record = data as Record<string, unknown>;
  if (record.version !== BACKUP_VERSION) {
    return { ok: false, error: `Unsupported backup version: ${String(record.version)}.` };
  }
  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: typeof record.exportedAt === "string" ? record.exportedAt : "",
      favorites: parseIdList(record.favorites),
      theme: parseThemePreference(record.theme),
    },
  };
}

/** Overwrite favorites and theme with the backup's values. */
export function applyBackup(storage: KeyValueStorage, backup: Backup): void {
  storage.setItem(FAVORITES_KEY, JSON.stringify(backup.favorites));
  storage.setItem(THEME_STORAGE_KEY, backup.theme);
}

/** Remove every DevBox key (favorites, recent, theme, saved tool inputs). Returns how many were removed. */
export function clearAllLocalData(storage: EnumerableStorage): number {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(STORAGE_NAMESPACE)) keys.push(key);
  }
  keys.forEach((key) => storage.removeItem(key));
  return keys.length;
}
