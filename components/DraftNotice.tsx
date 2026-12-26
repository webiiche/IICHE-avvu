import { formatPortalDateTime } from '@/lib/portal-date';

export default function DraftNotice({ at, note, onDiscard }: { at: number | null; note?: string; onDiscard: () => void }) {
  if (!at) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-gray-800">
      <span>Your unsent work from {formatPortalDateTime(new Date(at))} is back.{note ? ` ${note}` : ''}</span>
      <button type="button" onClick={onDiscard} className="font-semibold text-gray-800 underline">Discard it</button>
    </div>
  );
}
