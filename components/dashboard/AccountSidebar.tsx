'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Briefcase, Calendar, CalendarDays, ChevronLeft, ClipboardList, FolderOpen, Gamepad2, Globe, Image as ImageIcon, LogOut, Moon, Newspaper, Search, ShieldCheck, Sun, User, Vote } from 'lucide-react';
import { isPortalAdmin, isPortalLeader } from '@/lib/permissions';
import { loadPortalShell } from '@/lib/portal-shell';
import { inMediaWing } from '@/lib/quick-search';
import { setUnreadBadge } from '@/lib/app-badge';

const NotificationBell = dynamic(() => import('@/components/dashboard/NotificationBell'), {
  ssr: false,
  loading: () => <div className="w-9 h-9 rounded-lg bg-white/50 animate-pulse" aria-hidden />,
});

export default function AccountSidebar({
  open,
  phoneOpen,
  onClose,
  onSearch,
}: {
  open: boolean;
  phoneOpen: boolean;
  onClose: () => void;
  onSearch: () => void;
}) {
  const [portalTheme, setPortalTheme] = useState<'dark-gradient' | 'light-gradient'>('dark-gradient');
  const [showHiring, setShowHiring] = useState(false);
  const [showElection, setShowElection] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showPhotos, setShowPhotos] = useState(false);

  useEffect(() => {
    void loadPortalShell().then((shell) => {
      const leader = isPortalLeader(shell?.profile);
      setShowHiring(leader && shell?.can_access_hiring === true);
      setShowElection(leader);
      setShowAdmin(isPortalAdmin(shell?.profile));
      // Admins reach this page from the admin panel.
      setShowPhotos(inMediaWing(shell?.memberships) && !isPortalAdmin(shell?.profile));
    });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('portal-theme');
      if (saved === 'light-gradient') setPortalTheme('light-gradient');
    } catch {
      // ignore
    }
  }, []);

  const lightMode = portalTheme === 'light-gradient';

  const applyTheme = (theme: 'dark-gradient' | 'light-gradient') => {
    setPortalTheme(theme);
    try {
      localStorage.setItem('portal-theme', theme);
      document.documentElement.setAttribute('data-portal-theme', theme === 'light-gradient' ? 'light' : 'dark');
    } catch {
      // ignore
    }
  };

  const itemClass =
    'flex flex-col items-center justify-center gap-1 w-full px-1 py-2.5 rounded-xl text-gray-700 hover:text-indigo-700 hover:bg-white/70 transition-colors portal-header-link';

  if (!open && !phoneOpen) return null;

  return (
    <aside data-dances className={`${phoneOpen ? 'flex' : 'hidden'} ${open ? 'md:flex' : 'md:hidden'} fixed top-0 left-0 z-[205] md:z-[60] h-dvh w-[4.75rem] flex-col items-center gap-1 border-r border-white/40 premium-panel px-1.5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3`}>
      <button
        type="button"
        onClick={onClose}
        className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl text-gray-600 hover:text-indigo-700"
        title="Close menu"
        aria-label="Close menu"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <Link href="/" className={itemClass} title="Go to the website">
        <Globe className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Website</span>
      </Link>
      <div className={itemClass}>
        <NotificationBell />
        <span className="text-[10px] font-medium leading-none text-center">Alerts</span>
      </div>
      {/* Scrolls on short screens. Alerts stay outside so their list is not cut off. */}
      <div className="mobile-clean-scroll flex w-full min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto [&>*]:shrink-0">
      <button type="button" onClick={onSearch} className={itemClass} title="Search (Ctrl+K)">
        <Search className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Search</span>
      </button>
      <Link href="/dashboard/profile" className={itemClass} title="Profile">
        <User className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Profile</span>
      </Link>
      <Link href="/dashboard/forms" className={itemClass} title="Forms">
        <ClipboardList className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Forms</span>
      </Link>
      <Link href="/dashboard/meetings" className={itemClass} title="Meetings">
        <Calendar className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Meetings</span>
      </Link>
      <Link href="/dashboard/events" className={itemClass} title="Events">
        <CalendarDays className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Events</span>
      </Link>
      <Link href="/dashboard/records" className={itemClass} title="Documents and statement of accounts">
        <FolderOpen className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Documents</span>
      </Link>
      <Link href="/dashboard/news" className={itemClass} title="Chemical engineering news, internships and our papers">
        <Newspaper className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">News</span>
      </Link>
      <Link href="/dashboard/games" className={itemClass} title="Games">
        <Gamepad2 className="w-5 h-5" aria-hidden />
        <span className="text-[10px] font-medium leading-none">Games</span>
      </Link>
      {showHiring && (
        <Link href="/dashboard/hiring" className={itemClass} title="Hiring">
          <Briefcase className="w-5 h-5" aria-hidden />
          <span className="text-[10px] font-medium leading-none">Hiring</span>
        </Link>
      )}
      {showElection && (
        <Link href="/dashboard/election" className={itemClass} title="Office bearers election">
          <Vote className="w-5 h-5" aria-hidden />
          <span className="text-[10px] font-medium leading-none">Election</span>
        </Link>
      )}
      {showPhotos && (
        <Link href="/dashboard/admin/slideshow" className={itemClass} title="Photos on the public website">
          <ImageIcon className="w-5 h-5" aria-hidden />
          <span className="text-[10px] font-medium leading-tight text-center">Website photos</span>
        </Link>
      )}
      {showAdmin && (
        <Link href="/dashboard/admin-control" className={itemClass} title="Admin control">
          <ShieldCheck className="w-5 h-5" aria-hidden />
          <span className="text-[10px] font-medium leading-tight text-center">Admin control</span>
        </Link>
      )}
      <button
        type="button"
        onClick={() => applyTheme(lightMode ? 'dark-gradient' : 'light-gradient')}
        className={itemClass}
        title={lightMode ? 'Switch to dark' : 'Switch to light'}
      >
        {lightMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        <span className="text-[10px] font-medium leading-none">{lightMode ? 'Dark' : 'Light'}</span>
      </button>
      </div>
      <form
        className="w-full shrink-0"
        action="/api/auth/signout"
        method="POST"
        onSubmit={() => {
          setUnreadBadge(0);
          try {
            localStorage.removeItem('portal-demo');
            document.cookie = 'portal-demo=; path=/; max-age=0; SameSite=Lax';
          } catch {
            /* ignore */
          }
        }}
      >
        <button type="submit" className={`${itemClass} text-rose-600 hover:text-rose-700`} title="Log out">
          <LogOut className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">Log out</span>
        </button>
      </form>
    </aside>
  );
}
