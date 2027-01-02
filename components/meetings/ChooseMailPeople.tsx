'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';

export type MailPerson = {
    id: string;
    name?: string | null;
    email?: string | null;
    role?: string | null;
    executive_role?: string | null;
    committeeName?: string | null;
};

export function canBeMailed(person: MailPerson) {
    return String(person.email || '').includes('@');
}

/** Tick the people a meeting mail should go to. Nobody is ticked to begin with. */
export default function ChooseMailPeople({
    people,
    chosen,
    onChange,
    disabled = false,
}: {
    people: MailPerson[];
    chosen: string[];
    onChange: (ids: string[]) => void;
    disabled?: boolean;
}) {
    const [search, setSearch] = useState('');
    const wanted = search.trim().toLowerCase();
    const detail = (p: MailPerson) =>
        [p.executive_role || p.role, p.committeeName].filter(Boolean).join(' · ').replace(/_/g, ' ');
    const shown = people
        .filter((p) => !wanted || `${p.name || ''} ${p.email || ''} ${detail(p)}`.toLowerCase().includes(wanted))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    const picked = new Set(chosen);

    return (
        <fieldset disabled={disabled} className="rounded-xl border border-gray-200 bg-white/70 p-3">
            <legend className="sr-only">Choose who gets the mail</legend>
            <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    // Enter must not save the form around this list.
                    onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
                    placeholder="Search participants"
                    aria-label="Search participants"
                    className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm"
                />
            </div>
            <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="text-gray-600" aria-live="polite">{chosen.length} selected</span>
                <button
                    type="button"
                    onClick={() => onChange([...new Set([...chosen, ...shown.filter(canBeMailed).map((p) => p.id)])])}
                    className="py-1 text-indigo-600 hover:text-indigo-800"
                >
                    {wanted ? 'Select all shown' : 'Select all'}
                </button>
                {chosen.length > 0 && (
                    <button type="button" onClick={() => onChange([])} className="py-1 text-gray-500 hover:text-gray-700">
                        Clear
                    </button>
                )}
            </div>
            <div className="max-h-64 overflow-y-auto">
                {shown.length === 0 && <p className="py-3 text-center text-sm text-gray-500">No participants found.</p>}
                {shown.map((p) => {
                    const mailable = canBeMailed(p);
                    return (
                        <label
                            key={p.id}
                            className={`flex items-center gap-3 rounded-lg px-2 py-2 ${mailable ? 'cursor-pointer hover:bg-indigo-50' : 'opacity-50'}`}
                        >
                            <input
                                type="checkbox"
                                checked={picked.has(p.id)}
                                disabled={!mailable}
                                onChange={(event) =>
                                    onChange(event.target.checked ? [...chosen, p.id] : chosen.filter((id) => id !== p.id))
                                }
                                className="h-4 w-4 flex-shrink-0 accent-indigo-600"
                            />
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-gray-800">{p.name || p.email || 'Member'}</span>
                                <span className="block truncate text-xs text-gray-500">
                                    {[detail(p), mailable ? p.email : 'No email saved'].filter(Boolean).join(' · ')}
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
