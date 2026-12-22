'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ClipboardCheck, Copy, Download } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { escapeHtml, wordHtmlDocument } from '@/lib/formal-doc-export';
import { buildMeetingReport, formatTimeSpent, meetingReportText, timeSpentLabel } from '@/lib/meeting-report';

export default function MeetingReport({
  meeting,
  participants,
  attendance,
  currentUserId,
  isManager,
  live,
  version,
}: {
  meeting: any;
  participants: any[];
  attendance: any[];
  currentUserId?: string;
  isManager: boolean;
  live: boolean;
  /** Changes when minutes or feedback are saved, so the report reloads them. */
  version: number;
}) {
  const [minutes, setMinutes] = useState('');
  const [feedback, setFeedback] = useState<{ rating: number; comment: string | null }[]>([]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    void (async () => {
      const [minutesRes, feedbackRes] = await Promise.all([
        supabase
          .from('meeting_minutes')
          .select('content')
          .eq('meeting_id', meeting.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        isManager
          ? supabase.from('meeting_feedback').select('rating, comment').eq('meeting_id', meeting.id)
          : Promise.resolve({ data: [] }),
      ]);
      if (cancelled) return;
      setMinutes((minutesRes.data as { content?: string } | null)?.content || '');
      setFeedback((feedbackRes.data || []) as { rating: number; comment: string | null }[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [meeting.id, isManager, version]);

  const uploadedMinutes = String(meeting.minutes || '');
  const uploadedIsLink = uploadedMinutes.startsWith('http');

  const report = useMemo(
    () =>
      buildMeetingReport({
        meeting,
        participants,
        attendance,
        minutes: minutes || (uploadedMinutes ? (uploadedIsLink ? `See the uploaded minutes: ${uploadedMinutes}` : uploadedMinutes) : ''),
        feedback,
      }),
    [meeting, participants, attendance, minutes, uploadedMinutes, uploadedIsLink, feedback],
  );

  const myRow = report.attendees.find((p) => p.id === currentUserId);
  const longest = report.attendees[0]?.seconds || 0;

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(meetingReportText(report));
      toast.success('Report copied');
    } catch {
      toast.error('Could not copy the report');
    }
  }

  function downloadReport() {
    const body = escapeHtml(meetingReportText(report)).replace(/\n/g, '<br/>');
    const url = URL.createObjectURL(
      new Blob([wordHtmlDocument(`<div class="body-text">${body}</div>`)], { type: 'application/msword;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `Report_${report.title.replace(/[^\p{L}\p{N}]+/gu, '_')}.doc`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="premium-panel mt-6 rounded-2xl p-6 shadow-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800">
          <ClipboardCheck className="h-5 w-5 text-emerald-600" /> Meeting report
        </h3>
        {isManager && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void copyReport()}
              className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-100"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              type="button"
              onClick={downloadReport}
              className="flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100"
            >
              <Download className="h-3.5 w-3.5" /> Word
            </button>
          </div>
        )}
      </div>

      {live && <p className="mb-3 text-sm text-green-700">The meeting is still going on. This is the report so far.</p>}

      {isManager ? (
        <p className="text-sm leading-relaxed text-gray-700">{report.summary.join(' ')}</p>
      ) : (
        <p className="text-sm leading-relaxed text-gray-700">
          {report.summary[0]}
          {myRow && myRow.seconds > 0 ? ` You spent ${formatTimeSpent(myRow.seconds)} in the room.` : ''}
        </p>
      )}

      {report.agenda && (
        <div className="mt-4">
          <h4 className="mb-1 text-sm font-semibold text-gray-600">Agenda</h4>
          <p className="whitespace-pre-wrap text-sm text-gray-700">{report.agenda}</p>
        </div>
      )}

      <div className="mt-4">
        <h4 className="mb-1 text-sm font-semibold text-gray-600">What was discussed</h4>
        {!minutes && uploadedIsLink ? (
          <a href={uploadedMinutes} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            Open the uploaded minutes
          </a>
        ) : (
          <p className={`whitespace-pre-wrap text-sm ${report.minutes ? 'text-gray-700' : 'text-gray-500'}`}>
            {report.minutes || 'No minutes yet. Points added under Minutes of Meeting below will appear here.'}
          </p>
        )}
      </div>

      {isManager && report.attendees.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-semibold text-gray-600">Time each person spent</h4>
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {report.attendees.map((person) => (
              <li key={person.id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-gray-800">{person.name}</span>
                  <span className="shrink-0 font-medium tabular-nums text-gray-600">{timeSpentLabel(person)}</span>
                </div>
                {person.seconds > 0 && (
                  <div className="mt-1 h-1.5 rounded-full bg-gray-200/70">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(2, (person.seconds / longest) * 100)}%` }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
