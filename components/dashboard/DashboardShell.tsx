'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Globe, PanelLeft, Search } from 'lucide-react';
import AccountSidebar from '@/components/dashboard/AccountSidebar';
import { usePortalName } from '@/components/PortalName';
import { setUnreadBadge } from '@/lib/app-badge';
import { loadPortalShell } from '@/lib/portal-shell';

const QuickSearch = dynamic(() => import('@/components/dashboard/QuickSearch'), { ssr: false });

const STORAGE_KEY = 'portal-sidebar';

type SidebarControls = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSearch: () => void;
};

const SidebarContext = createContext<SidebarControls | null>(null);

/** Menu and search buttons in the page header while the sidebar, which has both, is closed. */
export function SidebarMenuButton() {
  const ctx = useContext(SidebarContext);
  if (!ctx || ctx.open) return null;
  const buttonClass =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-gray-700 shadow-sm hover:text-indigo-700';
  return (
    <>
      <button type="button" onClick={ctx.onOpen} className={buttonClass} title="Open menu" aria-label="Open menu">
        <PanelLeft className="w-5 h-5" />
      </button>
      <button type="button" onClick={ctx.onSearch} className={buttonClass} title="Search (Ctrl+K)" aria-label="Search">
        <Search className="w-5 h-5" />
      </button>
      <Link href="/" className={buttonClass} title="Go to the website" aria-label="Go to the website">
        <Globe className="w-5 h-5" />
      </Link>
    </>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  usePortalName();
  const [open, setOpen] = useState(true);
  const [searching, setSearching] = useState(false);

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
      if (shell) setUnreadBadge(shell.notifications.filter((n) => n.read !== true).length);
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
    onOpen: () => setOpenPersist(true),
    onClose: () => setOpenPersist(false),
    onSearch: () => setSearching(true),
  };

  return (
    <SidebarContext.Provider value={controls}>
      <AccountSidebar open={open} onClose={controls.onClose} onSearch={controls.onSearch} />
      <div className={open ? 'pl-[4.75rem] transition-[padding] duration-200' : ''}>{children}</div>
      {searching && <QuickSearch onClose={() => setSearching(false)} />}
    </SidebarContext.Provider>
  );
}
