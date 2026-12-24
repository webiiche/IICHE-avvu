/**
 * What the signed-in member last saw on each page, kept in memory while the portal is open.
 * Pages show it at once and then replace it with a fresh copy. Closing or reloading clears it.
 */
const pages = new Map<string, { userId: string; value: unknown }>();

export function rememberPage(page: string, userId: string, value: unknown) {
  pages.set(page, { userId, value });
}

export function recallPage<T>(page: string, userId: string): T | null {
  const kept = pages.get(page);
  return kept?.userId === userId ? (kept.value as T) : null;
}
