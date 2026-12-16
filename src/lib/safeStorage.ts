/**
 * localStorage access that never throws. Storage can be unavailable (private
 * mode, blocked cookies, quota), and callers treat that as "nothing stored".
 */
export function safeGetItem(
  key: string,
  fallback: string | null = null
): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return fallback;
  }
}

export function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Persisting is best-effort; the app works without it.
  }
}
