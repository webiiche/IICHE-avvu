/** Set for a visit once the doors of the portal have opened (components/dashboard/PortalOpening.tsx). */
export const PORTAL_OPENING_KEY = 'portal-opening-seen';

/** Call at login, so that the key and the doors are shown again. */
export function replayPortalOpening() {
  try {
    sessionStorage.removeItem(PORTAL_OPENING_KEY);
  } catch {}
}
