'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { loadPortalShell } from '@/lib/portal-shell';
import { pagesFor, searchPages } from '@/lib/quick-search';

/** Ctrl+K (or the Search button): type a few letters and jump to a page. */
export default function QuickSearch({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [pages, setPages] = useState(() => pagesFor(null));
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let active = true;
    const before = document.activeElement as HTMLElement | null;
    void loadPortalShell().then((shell) => {
      if (active && shell) setPages(pagesFor(shell));
    }).catch(() => {});
    return () => {
      active = false;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const found = useMemo(() => searchPages(pages, text), [pages, text]);

  useEffect(() => {
    list.current?.children[chosen]?.scrollIntoView({ block: 'nearest' });
  }, [chosen]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'Tab') e.preventDefault();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (found.length) setChosen((chosen + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && found[chosen]) {
      e.preventDefault();
      go(found[chosen].href);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search the portal"
      className="fixed inset-0 z-[210] flex items-start justify-center bg-black/60 px-3 pt-[10vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="premium-panel flex max-h-[70dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 border-b border-gray-500/30 px-4">
          <Search className="h-5 w-5 shrink-0 text-gray-500" aria-hidden />
          <input
            id="quick-search-input"
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="quick-search-list"
            aria-activedescendant={found[chosen] ? `quick-search-${chosen}` : undefined}
            aria-label="Search the portal"
            autoComplete="off"
            enterKeyHint="go"
            placeholder="Go to a page"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setChosen(0);
            }}
            className="h-14 min-w-0 flex-1 text-base text-gray-900 outline-none"
          />
          <button type="button" onClick={onClose} className="shrink-0 text-sm font-semibold text-gray-600">Close</button>
        </div>
        <ul id="quick-search-list" ref={list} role="listbox" aria-label="Pages" className="overflow-y-auto p-2">
          {found.map((page, i) => (
            <li
              key={page.href}
              id={`quick-search-${i}`}
              role="option"
              aria-selected={i === chosen}
              onClick={() => go(page.href)}
              onMouseMove={() => setChosen(i)}
              className={`cursor-pointer rounded-xl px-3 py-2.5 ${i === chosen ? 'bg-indigo-500/20' : ''}`}
            >
              <span className="block text-sm font-semibold text-gray-900">{page.title}</span>
              <span className="block text-xs text-gray-500">{page.hint}</span>
            </li>
          ))}
        </ul>
        {found.length === 0 && <p role="status" className="px-5 pb-6 pt-3 text-sm text-gray-500">No page by that name</p>}
      </div>
    </div>
  );
}
