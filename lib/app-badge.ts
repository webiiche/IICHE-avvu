/** Where the page leaves the unread count for public/sw.js, which adds one for each alert that arrives. */
const BADGE_CACHE = 'iiche-badge';
const BADGE_URL = '/__unread-count';

/** The unread number on the installed app's icon. Does nothing in browsers without it. */
export function setUnreadBadge(count: number): void {
  if (typeof navigator === 'undefined' || !('setAppBadge' in navigator)) return;
  void (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
  if ('caches' in window) {
    void caches.open(BADGE_CACHE).then((cache) => cache.put(BADGE_URL, new Response(String(count)))).catch(() => {});
  }
}
