/** Half-written work kept on this device only (hooks/useDraft.ts). Forgotten after 30 days. */
const PREFIX = 'portal-draft:';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export function readDraft<T>(key: string, now: number = Date.now()): { value: T; at: number } | null {
  try {
    const draft = JSON.parse(localStorage.getItem(PREFIX + key) || 'null');
    if (!draft || typeof draft.at !== 'number') return null;
    if (now - draft.at > KEEP_MS) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: unknown, now: number = Date.now()): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ value, at: now }));
  } catch {
    // Storage full or blocked: the form still works, only without a draft.
  }
}

export function removeDraft(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}
