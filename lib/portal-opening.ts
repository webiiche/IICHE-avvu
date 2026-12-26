/** Set for a visit once the doors of the portal have opened (components/dashboard/PortalOpening.tsx). */
export const PORTAL_OPENING_KEY = 'portal-opening-seen';

/** The approvals already shown in the window of the president and vice president (components/dashboard/LeaderApprovals.tsx). */
export const LEADER_WINDOW_KEY = 'leader-approvals-seen';

/** Call at login, so that the key, the doors and the approvals window are shown again. */
export function replayPortalOpening() {
  try {
    sessionStorage.removeItem(PORTAL_OPENING_KEY);
    sessionStorage.removeItem(LEADER_WINDOW_KEY);
  } catch {}
}
