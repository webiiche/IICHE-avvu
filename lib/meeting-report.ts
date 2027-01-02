import { portalRoomIdOf } from '@/lib/meeting-link';
import { formatPortalDate, formatPortalDateTime } from '@/lib/portal-date';

/** The room saves each person's time every 45 seconds; allow for slow background tabs. */
export const LIVE_HEARTBEAT_WINDOW_MS = 150_000;

type MeetingLike = {
  title?: string | null;
  status?: string | null;
  meeting_date: string;
  duration?: number | null;
  meeting_type?: string | null;
  meeting_link?: string | null;
  platform?: string | null;
  location?: string | null;
  agenda?: string | null;
  creator?: { name?: string | null } | null;
  committee?: { name?: string | null } | null;
};

type PersonLike = {
  id: string;
  name?: string | null;
  live_total_seconds?: number | null;
  joined_portal_room?: boolean;
};

export function isPortalRoom(meeting: Pick<MeetingLike, 'meeting_link' | 'platform'>): boolean {
  return meeting.meeting_link ? !!portalRoomIdOf(meeting.meeting_link) : meeting.platform === 'internal_portal';
}

/**
 * Portal rooms are live while someone is in them. Other meetings (in person,
 * Teams, Zoom) cannot be observed, so they are live during their scheduled time.
 */
export function isMeetingLive(meeting: MeetingLike, peopleInRoom: number, now: number): boolean {
  const status = String(meeting.status || '').toLowerCase();
  if (status === 'cancelled') return false;
  if (peopleInRoom > 0) return true;
  if (status === 'completed') return false;
  if (status === 'ongoing') return true;
  if (isPortalRoom(meeting)) return false;
  const start = new Date(meeting.meeting_date).getTime();
  return now >= start && now < start + (meeting.duration || 60) * 60_000;
}

export function formatTimeSpent(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours === 0) return `${minutes} min`;
  return minutes ? `${hours}h ${minutes} min` : `${hours}h`;
}

export type ReportPerson = { id: string; name: string; seconds: number; joined: boolean };

export type MeetingReportData = {
  title: string;
  summary: string[];
  attendees: ReportPerson[];
  agenda: string;
  minutes: string;
  comments: string[];
};

export function buildMeetingReport({
  meeting,
  participants,
  attendance,
  minutes,
  feedback,
}: {
  meeting: MeetingLike;
  participants: PersonLike[];
  attendance: { user_id: string; status: string }[];
  minutes?: string | null;
  feedback: { rating: number; comment?: string | null }[];
}): MeetingReportData {
  const present = new Set(attendance.filter((r) => r.status === 'present').map((r) => r.user_id));
  const attendees = participants
    .map((p) => ({
      id: p.id,
      name: p.name || 'Member',
      seconds: p.live_total_seconds || 0,
      joined: !!p.joined_portal_room || (p.live_total_seconds || 0) > 0,
    }))
    .filter((p) => p.joined || present.has(p.id))
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));

  const online = meeting.meeting_type === 'online';
  const place = online ? 'online' : meeting.location ? `in person at ${meeting.location}` : 'in person';
  const summary = [
    `${meeting.title || 'The meeting'} was scheduled for ${formatPortalDateTime(meeting.meeting_date)}, ${place}, for ${meeting.duration || 60} minutes.`,
  ];
  const host = [
    meeting.creator?.name ? `Organised by ${meeting.creator.name}` : '',
    meeting.committee?.name ? `for ${meeting.committee.name}` : '',
  ].filter(Boolean).join(' ');
  if (meeting.creator?.name) summary.push(`${host}.`);

  summary.push(
    attendees.length
      ? `${attendees.length} of ${participants.length} people attended.`
      : 'No attendance has been recorded.',
  );

  const timed = attendees.filter((p) => p.seconds > 0);
  if (timed.length) {
    const average = timed.reduce((sum, p) => sum + p.seconds, 0) / timed.length;
    summary.push(
      `Average time in the room was ${formatTimeSpent(average)}. ${timed[0].name} stayed longest (${formatTimeSpent(timed[0].seconds)}).`,
    );
  }
  if (feedback.length) {
    const rating = feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length;
    summary.push(
      `Feedback averaged ${rating.toFixed(1)} out of 5 from ${feedback.length} ${feedback.length === 1 ? 'person' : 'people'}.`,
    );
  }

  return {
    title: meeting.title || 'Meeting',
    summary,
    attendees,
    agenda: meeting.agenda?.trim() || '',
    minutes: minutes?.trim() || '',
    comments: feedback.map((f) => f.comment?.trim() || '').filter(Boolean),
  };
}

export function timeSpentLabel(person: ReportPerson): string {
  if (person.seconds > 0) return formatTimeSpent(person.seconds);
  return person.joined ? 'Under a minute' : 'Time not tracked';
}

export function meetingReportText(report: MeetingReportData): string {
  const sections = [`MEETING REPORT: ${report.title}`, report.summary.join('\n')];
  if (report.agenda) sections.push(`Agenda\n${report.agenda}`);
  sections.push(`What was discussed\n${report.minutes || 'No minutes were written.'}`);
  if (report.attendees.length) {
    sections.push(`Time spent\n${report.attendees.map((p) => `- ${p.name}: ${timeSpentLabel(p)}`).join('\n')}`);
  }
  if (report.comments.length) {
    sections.push(`Feedback comments\n${report.comments.map((c) => `- ${c}`).join('\n')}`);
  }
  sections.push(`Report made on ${formatPortalDate(new Date())}`);
  return sections.join('\n\n');
}
