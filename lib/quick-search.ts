import { isPortalAdmin, isPortalLeader } from '@/lib/permissions';
import type { PortalShell } from '@/lib/portal-shell';

type Audience = 'everyone' | 'hiring' | 'leader' | 'faculty' | 'admin' | 'media' | 'super-admin';

export type SearchPage = { href: string; title: string; hint: string; words?: string; who?: Audience };

/** Pages offered by the quick search. This only decides what is listed; every page still checks access itself. */
export const SEARCH_PAGES: SearchPage[] = [
  { href: '/dashboard', title: 'Dashboard', hint: 'Home', words: 'main start wings notice board' },
  { href: '/dashboard/profile', title: 'Profile', hint: 'Your details, photo and settings', words: 'account password theme birthday photo bio notifications install' },
  { href: '/dashboard/calendar', title: 'Calendar', hint: 'Events, meetings and holidays', words: 'dates schedule academic exam' },
  { href: '/dashboard/notices', title: 'Notice board', hint: 'Chapter notices', words: 'announcements news' },
  { href: '/dashboard/news', title: 'Chemical engineering news', hint: 'Industry, innovations, incidents, internships and our papers', words: 'jobs apprentice research publications projects department safety' },
  { href: '/dashboard/notifications', title: 'Notifications', hint: 'All your alerts', words: 'unread bell' },
  { href: '/chat', title: 'Chat', hint: 'Messages and groups', words: 'whatsapp talk' },
  { href: '/dashboard/ai', title: 'IIChE AI', hint: 'Ask the assistant', words: 'bot help question' },
  { href: '/dashboard/meetings', title: 'Meetings', hint: 'Upcoming and past meetings', words: 'join video call attendance' },
  { href: '/dashboard/meetings/create', title: 'Create a meeting', hint: 'Schedule a new meeting', words: 'new add online' },
  { href: '/dashboard/minutes', title: 'Minutes of Meeting', hint: 'Uploaded minutes', words: 'mom record' },
  { href: '/dashboard/events', title: 'Events', hint: 'Every event page in one place', words: 'programs' },
  { href: '/events', title: 'All Events', hint: 'Public list of events', words: 'upcoming register share' },
  { href: '/dashboard/past-events', title: 'Past Events', hint: 'Completed events', words: 'photos history' },
  { href: '/dashboard/find-photos', title: 'Find my photos', hint: 'Search event photos with a selfie', words: 'face pictures images gallery' },
  { href: '/dashboard/propose-event', title: 'Propose an event', hint: 'Send a new event for approval', words: 'proposal new add create' },
  { href: '/dashboard/proposals', title: 'Event Proposals', hint: 'Review and approve', words: 'pending approval' },
  { href: '/dashboard/tasks', title: 'Tasks', hint: 'Work for your wing', words: 'todo assign deadline' },
  { href: '/dashboard/reports', title: 'Event Reports', hint: 'Reports of events', words: 'idp editorial' },
  { href: '/dashboard/forms', title: 'Forms', hint: 'Fill in or manage forms', words: 'survey feedback registration responses' },
  { href: '/dashboard/documents', title: 'Documents', hint: 'Wing documents', words: 'files upload onedrive' },
  { href: '/dashboard/accounts', title: 'Statement of Accounts', hint: 'Finance records', words: 'money budget treasurer balance expense income' },
  { href: '/dashboard/games', title: 'Games', hint: 'ChemWord, Word Ladder and question of the day', words: 'wordle puzzle play fun quiz leaderboard' },
  { href: '/events/kick-off', title: 'Kick Off', hint: 'Football: results, winners and points table', words: 'kickoff smashoff tournament match scores' },
  { href: '/events/smash-off', title: 'Smash Off', hint: 'Badminton: results, winners and points table', words: 'kickoff smashoff tournament match scores' },
  { href: '/dashboard/hiring', title: 'Hiring', hint: 'Applications and interviews', words: 'recruitment', who: 'hiring' },
  { href: '/dashboard/election', title: 'Office bearers election', hint: 'Voting', words: 'vote president', who: 'leader' },
  { href: '/dashboard/faculty', title: 'Faculty', hint: 'Faculty approvals', words: 'approve', who: 'faculty' },
  { href: '/dashboard/admin', title: 'Admin Panel', hint: 'All admin tools', words: 'control', who: 'admin' },
  { href: '/dashboard/admin/users', title: 'User Management', hint: 'Activate or deactivate users', words: 'members people', who: 'admin' },
  { href: '/dashboard/admin/add-user', title: 'Add User', hint: 'Create a new account', words: 'new member', who: 'admin' },
  { href: '/dashboard/admin/approvals', title: 'User Approvals', hint: 'Approve and assign users', words: 'pending members', who: 'admin' },
  { href: '/dashboard/member-profiles', title: 'Member profiles', hint: 'Photos and bios of members', words: 'people', who: 'admin' },
  { href: '/dashboard/admin/committees', title: 'Edit Committees', hint: 'Wing details', words: 'wings', who: 'admin' },
  { href: '/dashboard/admin/events', title: 'Manage all events', hint: 'Edit or delete events', words: 'admin', who: 'admin' },
  { href: '/dashboard/admin/slideshow', title: 'Homepage photos', hint: 'Slideshow on the website', words: 'images pictures media landing', who: 'media' },
  { href: '/dashboard/find-photos/links', title: 'Guest photo links', hint: 'QR codes for guests to find their photos', words: 'selfie share event code', who: 'media' },
  { href: '/dashboard/admin/logo', title: 'Logo Management', hint: 'Portal logo', words: 'icon', who: 'admin' },
  { href: '/dashboard/admin/gifts', title: 'Gift messages', hint: 'Christmas gift messages', words: 'christmas', who: 'admin' },
  { href: '/dashboard/kickoff', title: 'Kickoff Control', hint: 'Manage the football tournament', words: 'referee', who: 'admin' },
  { href: '/dashboard/smashoff', title: 'Smash Off Control', hint: 'Manage the badminton tournament', words: 'umpire', who: 'admin' },
  { href: '/dashboard/workflow-config', title: 'Workflow Config', hint: 'Approval steps', words: 'settings', who: 'super-admin' },
];

/** The Multimedia and Content Creation Wing looks after the photos on the public website. */
const MEDIA_WING = 'ea48d469-1264-4d2f-9a5c-6c35d01625b7';
export function inMediaWing(memberships: PortalShell['memberships'] | undefined): boolean {
  return memberships?.some((row) => row.committee_id === MEDIA_WING) ?? false;
}

export function pagesFor(shell: (Pick<PortalShell, 'profile' | 'can_access_hiring'> & Partial<Pick<PortalShell, 'memberships'>>) | null): SearchPage[] {
  const profile = shell?.profile;
  const leader = isPortalLeader(profile);
  const allowed: Record<Audience, boolean> = {
    everyone: true,
    leader,
    hiring: leader && shell?.can_access_hiring === true,
    faculty: profile?.is_faculty === true,
    admin: isPortalAdmin(profile),
    media: isPortalAdmin(profile) || inMediaWing(shell?.memberships),
    'super-admin': profile?.role === 'super_admin',
  };
  return SEARCH_PAGES.filter((page) => allowed[page.who ?? 'everyone']);
}

/** Every typed word has to start a word of the page. Matches in the title come first. */
export function searchPages(pages: SearchPage[], typed: string): SearchPage[] {
  const wanted = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!wanted.length) return pages;
  const starts = (text: string, word: string) => ` ${text.toLowerCase()}`.includes(` ${word}`);
  return pages
    .map((page) => {
      const all = `${page.title} ${page.hint} ${page.words ?? ''}`;
      if (!wanted.every((word) => starts(all, word))) return null;
      const score = wanted.every((word) => starts(page.title, word))
        ? page.title.toLowerCase().startsWith(wanted[0]) ? 0 : 1
        : 2;
      return { page, score };
    })
    .filter((hit): hit is { page: SearchPage; score: number } => hit !== null)
    .sort((a, b) => a.score - b.score)
    .map((hit) => hit.page);
}
