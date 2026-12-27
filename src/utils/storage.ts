/**
 * Safe browser localStorage helpers for the frontend prototype.
 *
 * IMPORTANT: localStorage is NOT a secure database. It is used strictly for
 * non-sensitive prototype state persistence across page refreshes.
 * Do NOT store raw Aadhaar numbers, passport scans, biometrics, or plaintext passwords.
 */

export function safeLoadJson<T>(
  key: string,
  fallback: T,
  validator?: (value: unknown) => value is T,
): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      console.warn(`[Bharat Yathra] Resetting invalid stored data for "${key}".`);
      window.localStorage.removeItem(key);
      return fallback;
    }
    return parsed as T;
  } catch {
    console.warn(`[Bharat Yathra] Ignoring corrupted localStorage entry for "${key}".`);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
    return fallback;
  }
}

export function safeSaveJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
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

export function isNonEmptyArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
