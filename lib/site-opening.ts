/** Set for a visit once the honeycomb of the website has played (components/landing/Intro.tsx). */
export const SITE_OPENING_KEY = 'site-intro-seen';

/** The same, while the website is open without loading a new page. */
export const siteOpening = { played: false };

/** The portal calls this, so that the website starts with the honeycomb each time someone comes back to it. */
export function replaySiteOpening() {
  siteOpening.played = false;
  document.documentElement.removeAttribute('data-no-intro');
  try {
    sessionStorage.removeItem(SITE_OPENING_KEY);
  } catch {}
}
