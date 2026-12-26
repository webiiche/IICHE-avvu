/** Set for a visit once the doors of the portal have opened (components/dashboard/PortalOpening.tsx). */
export const PORTAL_OPENING_KEY = 'portal-opening-seen';

/** The approvals already shown in the window of the president and vice president (components/dashboard/LeaderApprovals.tsx). */
export const LEADER_WINDOW_KEY = 'leader-approvals-seen';

/** The same, while the site is open without loading a new page. */
export const portalOpening = { played: false };

/** The website and the login page call this, so that the doors are shown each time someone goes into the portal. */
export function replayPortalDoors() {
  portalOpening.played = false;
  document.documentElement.removeAttribute('data-no-doors');
  try {
    sessionStorage.removeItem(PORTAL_OPENING_KEY);
  } catch {}
}

/** Call at login, so that the key, the doors and the approvals window are shown again. */
export function replayPortalOpening() {
  replayPortalDoors();
  try {
    sessionStorage.removeItem(LEADER_WINDOW_KEY);
  } catch {}
}
