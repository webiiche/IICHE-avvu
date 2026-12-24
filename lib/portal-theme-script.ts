import { DEMO_FLAG_COOKIE } from '@/lib/demo';

/**
 * Sets the theme before the first paint, and again on every page change (components/ChristmasTheme.tsx).
 * Christmas (1 to 25 Dec 2026 IST, see lib/christmas-theme.ts) is only for signed-in members. Visitors,
 * the demo, the sign-in pages, forms being filled in and all Kickoff and Smash Off pages keep the normal theme, with the light or dark choice saved before Christmas.
 */
export const portalThemeScript = `
(function () {
  function hasChristmas() {
    if (/^smashoff\\./.test(location.hostname)) return false;
    if (/^\\/(login|signup|reset-password|forms|(dashboard\\/)?(kickoff|smashoff))(\\/|$)/.test(location.pathname)) return false;
    if (/^\\/dashboard\\/forms\\/[0-9a-f-]{36}\\/?$/.test(location.pathname)) return false;
    var names = document.cookie.split(';').map(function (c) { return c.trim(); });
    if (names.indexOf('${DEMO_FLAG_COOKIE}=1') >= 0) return false;
    return names.some(function (c) { return /^sb-.+-auth-token(\\.0)?=./.test(c); });
  }
  window.applyPortalTheme = function () {
    var root = document.documentElement;
    var christmas = false;
    try {
      var ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      christmas = ist.getFullYear() === 2026 && ist.getMonth() === 11 && ist.getDate() <= 25 && hasChristmas();
      var backup = localStorage.getItem('portal-theme-christmas-backup');
      if (christmas) {
        if (backup === null) localStorage.setItem('portal-theme-christmas-backup', localStorage.getItem('portal-theme') || '');
        localStorage.setItem('portal-theme', 'dark-gradient');
      } else if (backup !== null) {
        if (backup) localStorage.setItem('portal-theme', backup);
        else localStorage.removeItem('portal-theme');
        localStorage.removeItem('portal-theme-christmas-backup');
      }
      root.setAttribute('data-portal-theme', localStorage.getItem('portal-theme') === 'light-gradient' ? 'light' : 'dark');
    } catch (e) {
      root.setAttribute('data-portal-theme', 'dark');
    }
    if (christmas) root.setAttribute('data-christmas', 'true');
    else root.removeAttribute('data-christmas');
    return christmas;
  };
  window.applyPortalTheme();
})();
`;
