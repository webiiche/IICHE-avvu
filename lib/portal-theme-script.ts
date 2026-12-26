import { DEMO_FLAG_COOKIE } from '@/lib/demo';
import { FESTIVALS } from '@/lib/festivals';
import { NEW_YEAR_END, NEW_YEAR_START } from '@/lib/new-year-theme';

export type SeasonalTheme = 'christmas' | 'new-year' | '';

declare global {
  interface Window {
    applyPortalTheme?: () => SeasonalTheme;
  }
}

/**
 * Sets the theme before the first paint, and again on every page change (components/ChristmasTheme.tsx and NewYearTheme.tsx).
 * Christmas (1 to 25 Dec 2026 IST, see lib/christmas-theme.ts) and New Year (26 Dec 2026 to 7 Jan 2027 IST,
 * see lib/new-year-theme.ts) are only for signed-in members. Visitors,
 * the demo, the sign-in pages, forms being filled in and all Kickoff and Smash Off pages keep the normal theme, with the light or dark choice saved before Christmas.
 * The small festival themes (lib/festivals.ts) follow the same rules but keep the light or dark choice.
 * The public home page shows New Year and the festivals to visitors too.
 * That choice waits in 'portal-theme-christmas-backup' through both themes.
 */
export const portalThemeScript = `
(function () {
  function canDecorate(season) {
    if (/^smashoff\\./.test(location.hostname)) return false;
    if (location.pathname === '/' && season !== 'christmas') return true;
    if (/^\\/(login|signup|reset-password|forms|(dashboard\\/)?(kickoff|smashoff))(\\/|$)/.test(location.pathname)) return false;
    if (/^\\/dashboard\\/forms\\/[0-9a-f-]{36}\\/?$/.test(location.pathname)) return false;
    var names = document.cookie.split(';').map(function (c) { return c.trim(); });
    if (names.indexOf('${DEMO_FLAG_COOKIE}=1') >= 0) return false;
    return names.some(function (c) { return /^sb-.+-auth-token(\\.0)?=./.test(c); });
  }
  window.applyPortalTheme = function () {
    var root = document.documentElement;
    var season = '';
    var festival = '';
    try {
      var ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      var day = ist.getFullYear() + '-' + ('0' + (ist.getMonth() + 1)).slice(-2) + '-' + ('0' + ist.getDate()).slice(-2);
      if (day >= '2026-12-01' && day <= '2026-12-25') season = 'christmas';
      else if (day >= '${NEW_YEAR_START}' && day <= '${NEW_YEAR_END}') season = 'new-year';
      var festivals = ${JSON.stringify(FESTIVALS.map(({ id, from, to }) => [id, from, to]))};
      for (var i = 0; i < festivals.length; i++) if (day >= festivals[i][1] && day <= festivals[i][2]) festival = festivals[i][0];
      if ((season || festival) && !canDecorate(season)) season = festival = '';
      var backup = localStorage.getItem('portal-theme-christmas-backup');
      if (season) {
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
    if (season === 'christmas') root.setAttribute('data-christmas', 'true');
    else root.removeAttribute('data-christmas');
    if (season === 'new-year') root.setAttribute('data-newyear', 'true');
    else root.removeAttribute('data-newyear');
    if (festival) root.setAttribute('data-festival', festival);
    else root.removeAttribute('data-festival');
    return season;
  };
  window.applyPortalTheme();
})();
`;
