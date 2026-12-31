'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, PanelLeft } from 'lucide-react';
import AccountSidebar from '@/components/dashboard/AccountSidebar';
import { usePortalName } from '@/components/PortalName';
import { setUnreadBadge } from '@/lib/app-badge';
import { isPresidentOrVicePresident } from '@/lib/event-logistics';
import { replaySiteOpening } from '@/lib/site-opening';
import { loadPortalShell } from '@/lib/portal-shell';

const QuickSearch = dynamic(() => import('@/components/dashboard/QuickSearch'), { ssr: false });

const STORAGE_KEY = 'portal-sidebar';
const onPhone = () => window.matchMedia('(max-width: 767px)').matches;

type SidebarControls = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSearch: () => void;
  /** There are alerts that have not been read. */
  unread: boolean;
};

const SidebarContext = createContext<SidebarControls | null>(null);

const headerButton =
  'relative h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-gray-700 shadow-sm hover:text-indigo-700';

/** Menu and website buttons in the page header while the sidebar, which has both, is closed. On a phone it opens over the page. */
export function SidebarMenuButton() {
  const ctx = useContext(SidebarContext);
  if (!ctx) return null;
  return (
    <>
      <button type="button" onClick={ctx.onOpen} className={`flex ${ctx.open ? 'md:hidden' : ''} ${headerButton}`} title="Open menu" aria-label={ctx.unread ? 'Open menu, new alerts' : 'Open menu'}>
        <PanelLeft className="w-5 h-5" />
        {ctx.unread && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-rose-500" aria-hidden />}
      </button>
      {!ctx.open && (
        <Link href="/" className={`hidden md:flex ${headerButton}`} title="Go to the website" aria-label="Go to the website">
          <Globe className="w-5 h-5" />
        </Link>
      )}
    </>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  usePortalName();
  const [open, setOpen] = useState(true);
  // On a phone the sidebar lies over the page, and starts closed.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [searching, setSearching] = useState(false);
  const pathname = usePathname();

  useEffect(() => setPhoneOpen(false), [pathname]);
  useEffect(replaySiteOpening, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching((now) => !now);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The bell keeps the app icon up to date, but it is not there while the sidebar is closed.
  useEffect(() => {
    void loadPortalShell().then((shell) => {
      // Gold instead of violet on every page for the president and vice president (app/portal-look.css).
      document.documentElement.toggleAttribute('data-leader', isPresidentOrVicePresident(shell?.profile?.executive_role));
      if (!shell) return;
      const count = shell.notifications.filter((n) => n.read !== true).length;
      setUnreadBadge(count);
      setUnread(count > 0);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'closed') setOpen(false);
    } catch {
      // ignore
    }
  }, []);

  const setOpenPersist = (next: boolean) => {
    setOpen(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'open' : 'closed');
    } catch {
      // ignore
    }
  };

  const controls: SidebarControls = {
    open,
    onOpen: () => (onPhone() ? setPhoneOpen(true) : setOpenPersist(true)),
    onClose: () => (onPhone() ? setPhoneOpen(false) : setOpenPersist(false)),
    onSearch: () => {
      setPhoneOpen(false);
      setSearching(true);
    },
    unread,
  };

  return (
    <SidebarContext.Provider value={controls}>
      {phoneOpen && <button type="button" className="fixed inset-0 z-[204] bg-black/60 md:hidden" onClick={controls.onClose} aria-label="Close menu" />}
      <AccountSidebar open={open} phoneOpen={phoneOpen} onClose={controls.onClose} onSearch={controls.onSearch} />
      <div data-dances className={open ? 'md:pl-[4.75rem] transition-[padding] duration-200' : ''}>{children}</div>
      {searching && <QuickSearch onClose={() => setSearching(false)} />}
    </SidebarContext.Provider>
  );
}
