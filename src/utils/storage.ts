/**
 * Safe browser localStorage helpers for the frontend prototype.
 *
 * IMPORTANT: localStorage is NOT a secure database. It is used strictly for
 * non-sensitive prototype state persistence across page refreshes.
 * Do NOT store raw Aadhaar numbers, passport scans, biometrics, or plaintext passwords.
 */

export interface StorageLoadResult<T> {
  value: T;
  warning: string | null;
}

export function safeLoadJson<T>(
  key: string,
  fallback: T,
  validator?: (value: unknown) => value is T,
): StorageLoadResult<T> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { value: fallback, warning: null };
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      return {
        value: fallback,
        warning: `Stored data for "${key}" had an unexpected format and was safely skipped in memory (your browser key was left intact unless reset).`,
      };
    }
    return { value: parsed as T, warning: null };
  } catch {
    return {
      value: fallback,
      warning: `Could not parse corrupted localStorage JSON for "${key}". Loaded safe fallback data without crashing.`,
    };
  }
}

/**
 * Loads an array from localStorage while keeping every valid item and skipping
 * only malformed entries instead of silently discarding all user records.
 */
export function safeLoadArrayRecovering<T>(
  key: string,
  fallback: T[],
  itemValidator: (value: unknown) => value is T,
): StorageLoadResult<T[]> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { value: fallback, warning: null };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        value: fallback,
        warning: `Stored data for "${key}" was not a valid list. Loaded safe defaults without crashing.`,
      };
    }
    const valid: T[] = [];
    let skipped = 0;
    for (const item of parsed) {
      if (itemValidator(item)) {
        valid.push(item);
      } else {
        skipped += 1;
      }
    }
    return {
      value: valid,
      warning:
        skipped > 0
          ? `Skipped ${skipped} malformed record${skipped === 1 ? '' : 's'} in "${key}" while preserving ${valid.length} valid record${valid.length === 1 ? '' : 's'}.`
          : null,
    };
  } catch {
    return {
      value: fallback,
      warning: `Could not parse corrupted JSON in "${key}". Loaded safe defaults without crashing.`,
    };
  }
}

export interface StorageSaveResult {
  ok: boolean;
  error: string | null;
}

export function safeSaveJson<T>(key: string, value: T): StorageSaveResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        ok: false,
        error: `Browser localStorage is unavailable; "${key}" could not be saved.`,
      };
    }
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, error: null };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Storage write failed';
    return {
      ok: false,
      error: `Failed to save "${key}" to browser localStorage (${detail}). Changes were not persisted.`,
    };
  }
}

export function persistMultipleJson(
  entries: Array<{ key: string; value: unknown }>,
): { ok: boolean; failedKeys: string[]; error: string | null } {
  const failedKeys: string[] = [];
  const errors: string[] = [];
  for (const entry of entries) {
    const res = safeSaveJson(entry.key, entry.value);
    if (!res.ok) {
      failedKeys.push(entry.key);
      if (res.error) errors.push(res.error);
    }
  }
  if (failedKeys.length > 0) {
    const partialNote =
      failedKeys.length < entries.length
        ? ` Partial save occurred (${entries.length - failedKeys.length}/${entries.length} keys written).`
        : '';
    return {
      ok: false,
      failedKeys,
      error: `${errors[0]}${partialNote}`,
    };
  }
  return { ok: true, failedKeys: [], error: null };
}

export function safeRemoveKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function hasStorageKey(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
