'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ClipboardList, FileText, Image as ImageIcon, RotateCcw, UserPlus, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPortalDate } from '@/lib/portal-date';
import { LEADER_WINDOW_KEY } from '@/lib/portal-opening';
import { LEADER_APPROVAL_LABELS, loadLeaderApprovals, type LeaderApproval } from '@/lib/leader-approvals';

const ICONS = { proposal: FileText, rejection: RotateCcw, poster: ImageIcon, task: ClipboardList, members: UserPlus };

function readSeen(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(LEADER_WINDOW_KEY) || '[]');
  } catch {
    return [];
  }
}

function ApprovalList({ items, onOpen }: { items: LeaderApproval[]; onOpen?: () => void }) {
  return (
    <ul className="leader-list">
      {items.map((item) => {
        const Icon = ICONS[item.kind];
        return (
          <li key={item.key}>
            <Link href={item.href} onClick={onOpen} className="leader-item" data-kind={item.kind}>
              <span className="leader-item-icon"><Icon className="h-5 w-5" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="leader-item-kind">{LEADER_APPROVAL_LABELS[item.kind]}</span>
                <span className="leader-item-title">{item.title}</span>
                <span className="leader-item-detail">
                  {[item.detail, item.eventDate && formatPortalDate(item.eventDate)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="leader-item-go"><span className="max-sm:sr-only">Review</span> <ArrowRight className="h-4 w-4" aria-hidden /></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Home page of the president and vice president: everything that waits for them, first as a window over the page and
 * always at the top of it. Each one opens the event. The window comes at every login, and again when something new waits.
 */
export default function LeaderApprovals({ profile }: { profile: { id: string; executive_role: string | null; is_admin: boolean | null; role: string | null } }) {
  const [items, setItems] = useState<LeaderApproval[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { id, executive_role, is_admin, role } = profile;

  const load = useCallback(async () => {
    try {
      const list = await loadLeaderApprovals(createClient(), { id, executive_role, is_admin, role });
      setFailed(false);
      setItems(list);
      const seen = readSeen();
      if (list.some((item) => !seen.includes(item.key))) setOpen(true);
    } catch (error) {
      console.error('Approvals could not be loaded:', error);
      setFailed(true);
    }
  }, [id, executive_role, is_admin, role]);

  useEffect(() => {
    let lastLoad = Date.now();
    void load();
    // Coming back to the page asks again, at most once a minute.
    const onVisible = () => {
      if (document.hidden || Date.now() - lastLoad < 60_000) return;
      lastLoad = Date.now();
      void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(LEADER_WINDOW_KEY, JSON.stringify((items || []).map((item) => item.key)));
    } catch {}
  };

  const count = items?.length ?? 0;
  const showWindow = open && count > 0;
  useEffect(() => {
    const box = dialog.current;
    if (!box) return;
    if (!showWindow) {
      if (box.open) box.close();
      return;
    }
    if (box.open) return;
    // A dialog lies over everything, so it waits until the doors of the portal have opened.
    const timer = window.setInterval(() => {
      const doors = document.querySelector('.portal-opening');
      if (doors?.checkVisibility?.({ visibilityProperty: true })) return;
      window.clearInterval(timer);
      box.showModal();
    }, 100);
    return () => window.clearInterval(timer);
  }, [showWindow]);

  return (
    <>
      <section className="leader-panel" aria-labelledby="leader-panel-title">
        <h3 id="leader-panel-title" className="leader-panel-title">
          Waiting for you {items && <span className="leader-count">{count}</span>}
        </h3>
        {failed ? (
          <p className="leader-empty">
            Approvals could not be loaded.{' '}
            <button type="button" className="font-bold underline" onClick={() => void load()}>Try again</button>
          </p>
        ) : !items ? (
          <div className="h-20 animate-pulse rounded-2xl bg-white/10" />
        ) : count === 0 ? (
          <p className="leader-empty"><CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> Nothing is waiting for your approval.</p>
        ) : (
          <ApprovalList items={items} />
        )}
      </section>

      <dialog
        ref={dialog}
        className="leader-window"
        aria-labelledby="leader-window-title"
        onClose={close}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="leader-window-box">
          <header>
            <span className="leader-window-count">{count}</span>
            <h2 id="leader-window-title">{count === 1 ? 'Approval needs you' : 'Approvals need you'}</h2>
            <button type="button" onClick={close} aria-label="Close" className="leader-window-close"><X className="h-5 w-5" /></button>
          </header>
          <ApprovalList items={items || []} onOpen={close} />
          <button type="button" onClick={close} className="leader-window-later">Later</button>
        </div>
      </dialog>
    </>
  );
}
