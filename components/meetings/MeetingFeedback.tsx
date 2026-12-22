'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import { Mail, MessageSquareQuote, Star } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';

type FeedbackRow = {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profiles?: { name?: string | null } | { name?: string | null }[] | null;
};

function profileName(profiles: FeedbackRow['profiles']): string {
  const row = Array.isArray(profiles) ? profiles[0] : profiles;
  return String(row?.name || 'Member');
}

export default function MeetingFeedback({
  meetingId,
  meetingTitle,
  currentUser,
  attendance,
  joinedRoom,
  isManager,
  onSaved,
}: {
  meetingId: string;
  meetingTitle: string;
  currentUser: any;
  attendance: any[];
  /** The current user was in the portal room, even if nobody marked them present. */
  joinedRoom: boolean;
  isManager: boolean;
  onSaved?: () => void;
}) {
  const supabase = createClient();
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [mailSubject, setMailSubject] = useState('');
  const [mailMessage, setMailMessage] = useState('');
  const [mailing, setMailing] = useState(false);

  const myRow = rows.find((r) => r.user_id === currentUser?.id);
  const attended = joinedRoom || attendance.some(
    (r: any) => r.user_id === currentUser?.id && r.status === 'present',
  );

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('meeting_feedback')
      .select('*, profiles:user_id(name)')
      .eq('meeting_id', meetingId)
      .order('created_at', { ascending: false });
    setRows((data || []) as FeedbackRow[]);
  }, [meetingId, supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitFeedback() {
    if (!currentUser?.id) return;
    if (rating < 1) {
      toast.error('Pick a rating first');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('meeting_feedback').insert({
      meeting_id: meetingId,
      user_id: currentUser.id,
      rating,
      comment: comment.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Thanks for the feedback!');
    setRating(0);
    setComment('');
    onSaved?.();
    await load();
  }

  async function mailAttendees() {
    setMailing(true);
    try {
      const res = await fetch('/api/meetings/mail-attendees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingId,
          subject: mailSubject.trim() || undefined,
          message: mailMessage.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      toast.success(data.message || 'Mail sent');
      setMailOpen(false);
      setMailSubject('');
      setMailMessage('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send');
    } finally {
      setMailing(false);
    }
  }

  const showForm = attended && !myRow;
  const showManagerList = isManager && rows.length > 0;

  if (!showForm && !myRow && !showManagerList && !isManager) return null;

  return (
    <div className="mt-6 rounded-2xl border border-gray-200 bg-white/80 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
          <MessageSquareQuote className="w-5 h-5 text-indigo-500" /> Meeting feedback
        </h3>
        {isManager && (
          <button
            type="button"
            onClick={() => setMailOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Mail className="w-3.5 h-3.5" /> Mail attendees
          </button>
        )}
      </div>

      {showForm && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <p className="text-sm font-semibold text-gray-800 mb-2">How was the meeting?</p>
          <div className="flex gap-1 mb-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(0)}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                className="p-0.5"
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    n <= (hover || rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Anything to improve? (optional)"
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void submitFeedback()}
            disabled={saving}
            className="mt-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Sending…' : 'Submit feedback'}
          </button>
        </div>
      )}

      {myRow && (
        <p className="mb-2 flex items-center gap-2 text-sm text-gray-700">
          <span className="font-semibold">Your feedback:</span>
          <span className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} className={`w-4 h-4 ${n <= myRow.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
            ))}
          </span>
          {myRow.comment && <span className="text-gray-500">- {myRow.comment}</span>}
        </p>
      )}

      {mailOpen && isManager && (
        <div className="mb-3 rounded-xl border border-indigo-100 bg-white p-3 space-y-2">
          <input
            value={mailSubject}
            onChange={(e) => setMailSubject(e.target.value)}
            placeholder={`Subject (default: Feedback for ${meetingTitle})`}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <textarea
            value={mailMessage}
            onChange={(e) => setMailMessage(e.target.value)}
            rows={3}
            placeholder="Message to attendees (optional). They get a Give feedback button."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void mailAttendees()}
            disabled={mailing}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {mailing ? 'Sending…' : 'Send to attendees'}
          </button>
        </div>
      )}

      {showManagerList && (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl border border-gray-200 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-gray-900">{profileName(r.profiles)}</span>
                <span className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                  ))}
                </span>
                <span className="ml-auto text-[11px] text-gray-400">{formatPortalDateTime(r.created_at)}</span>
              </div>
              {r.comment && <p className="mt-1 text-sm text-gray-600">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}

      {!showForm && !myRow && !showManagerList && isManager && (
        <p className="text-sm text-gray-500">No feedback yet. People who joined or were marked present can leave feedback here.</p>
      )}
    </div>
  );
}
