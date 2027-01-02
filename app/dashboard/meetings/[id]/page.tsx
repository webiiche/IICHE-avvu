'use client';

import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import { useEffect, useRef, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter, useParams } from 'next/navigation';
import {
    ArrowLeft, Calendar, Clock, MapPin, Video, Users, Link2,
    ExternalLink, FileText, Globe, Monitor, Mail, Send, Loader2, X, Plus, Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '@/components/PageHeader';
import AddToCalendar from '@/components/events/AddToCalendar';
import { isAttendanceManager } from '@/lib/attendance-helpers';
import AttendanceSection from '@/components/attendance/AttendanceSection';
import MeetingFeedback from '@/components/meetings/MeetingFeedback';
import MeetingReport from '@/components/meetings/MeetingReport';
import LiveDot from '@/components/meetings/LiveDot';
import { useLiveMeetings } from '@/hooks/useLiveMeetings';
import { isMeetingLive } from '@/lib/meeting-report';
import { joinLabel, linkPlatform, portalRoomIdOf, readPastedLink } from '@/lib/meeting-link';
import MeetingPlaceChoice from '@/components/meetings/MeetingPlaceChoice';
import ChooseMailPeople from '@/components/meetings/ChooseMailPeople';
import { nanoid } from 'nanoid';
import { recallMeeting } from '@/lib/meetings-cache';
import MeetingMinutes from '@/components/MeetingMinutes';
import { formatPortalDate, formatPortalDateTime } from '@/lib/portal-date';

function toDatetimeLocalValue(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatLiveSeconds(sec: number) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}h ${m}m ${r}s`;
    if (m > 0) return `${m}m ${r}s`;
    return `${r}s`;
}

function peopleCount(n: number) {
    return n === 1 ? '1 person' : `${n} people`;
}

const PERSON_COLUMNS =
    'id, name, email, role, executive_role, is_faculty, is_admin, committee_members(committees(name))';

export default function MeetingDetailPage() {
    const [meeting, setMeeting] = useState<any>(null);
    const [participants, setParticipants] = useState<any[]>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [attendance, setAttendance] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    /** The meeting shows first; attendance, report and feedback wait for the people. */
    const [peopleState, setPeopleState] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [isManager, setIsManager] = useState(false);
    const [isEditorial, setIsEditorial] = useState(false);
    const [resendingInvites, setResendingInvites] = useState(false);
    const [choosingMail, setChoosingMail] = useState(false);
    /** Ids ticked to get the invitation mail. */
    const [mailTo, setMailTo] = useState<string[]>([]);
    const [mailedNames, setMailedNames] = useState<string[]>([]);
    const [canEditMeeting, setCanEditMeeting] = useState(false);
    const [editing, setEditing] = useState(false);
    const [savingEdit, setSavingEdit] = useState(false);
    const [editTitle, setEditTitle] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editType, setEditType] = useState<'online' | 'offline'>('offline');
    const [editOwnLink, setEditOwnLink] = useState(false);
    const [editLink, setEditLink] = useState('');
    const [editLocation, setEditLocation] = useState('');
    const [editWhen, setEditWhen] = useState('');
    const [editDuration, setEditDuration] = useState('60');
    const [editAgenda, setEditAgenda] = useState('');
    const supabase = createClient();
    const router = useRouter();
    const params = useParams();
    const peopleInRoom = useLiveMeetings(String(params.id)).get(String(params.id)) || 0;
    const live = !!meeting && isMeetingLive(meeting, peopleInRoom, Date.now());
    const wasLive = useRef(false);
    const [reportVersion, setReportVersion] = useState(0);
    const refreshReport = () => setReportVersion((v) => v + 1);

    function openEdit(source: any) {
        const when = source?.meeting_date ? new Date(source.meeting_date) : new Date();
        setEditTitle(source?.title || '');
        setEditDescription(source?.description || '');
        setEditType(source?.meeting_type === 'online' ? 'online' : 'offline');
        const outside = source?.meeting_link && !portalRoomIdOf(source.meeting_link) ? String(source.meeting_link) : '';
        setEditOwnLink(!!outside);
        setEditLink(outside);
        setEditLocation(source?.location || '');
        setEditWhen(Number.isNaN(when.getTime()) ? '' : toDatetimeLocalValue(when));
        setEditDuration(String(source?.duration || 60));
        setEditAgenda(source?.agenda || '');
        setMailTo([]);
        setMailedNames([]);
        setChoosingMail(false);
        setEditing(true);
    }

    /** Mails only these people. Anyone it did not reach stays ticked, ready to try again. */
    async function mailChosen(ids: string[]) {
        setResendingInvites(true);
        setMailedNames([]);
        let left = ids;
        try {
            const res = await fetch('/api/meetings/send-invites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ meetingId: meeting.id, userIds: ids }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to send the mail');
            left = Array.isArray(data.failedIds) ? data.failedIds : [];
            const reached = ids.filter((id) => !left.includes(id));
            setMailedNames(reached.map((id) => participants.find((p) => p.id === id)?.name || 'Member'));
            if (left.length > 0) toast.error(`Mail did not reach ${peopleCount(left.length)}. They are still ticked.`);
            else toast.success(`Mail sent to ${peopleCount(reached.length)}`);
        } catch (err: any) {
            toast.error(err.message || 'Failed to send the mail');
        } finally {
            setMailTo(left);
            setChoosingMail(left.length > 0);
            setResendingInvites(false);
        }
    }

    async function saveEdit() {
        if (!meeting) return;
        const title = editTitle.trim();
        if (!title) {
            toast.error('Meeting title is required');
            return;
        }
        const when = editWhen ? new Date(editWhen) : null;
        if (!when || Number.isNaN(when.getTime())) {
            toast.error('Choose a valid date and time');
            return;
        }
        const duration = parseInt(editDuration, 10);
        if (!Number.isFinite(duration) || duration <= 0) {
            toast.error('Enter a valid duration in minutes');
            return;
        }
        if (editType === 'offline' && !editLocation.trim()) {
            toast.error('Venue is required for an in-person meeting');
            return;
        }
        // Nothing here means the meeting keeps the link it has.
        const place: { meeting_link?: string; room_id?: string; require_approval?: boolean } = {};
        if (editType === 'online' && editOwnLink) {
            const pasted = readPastedLink(editLink);
            if ('error' in pasted) {
                toast.error(pasted.error);
                return;
            }
            place.meeting_link = pasted.link;
            place.require_approval = false;
        } else if (editType === 'online' && !portalRoomIdOf(meeting.meeting_link)) {
            place.room_id = meeting.room_id || nanoid();
            place.meeting_link = `${window.location.origin}/meet/${place.room_id}`;
        }
        setSavingEdit(true);
        try {
            const { error } = await (supabase as any)
                .from('meetings')
                .update({
                    title,
                    description: editDescription.trim() || null,
                    meeting_type: editType,
                    meeting_date: when.toISOString(),
                    duration,
                    location: editLocation.trim() || null,
                    agenda: editAgenda.trim() || null,
                    ...place,
                })
                .eq('id', meeting.id);
            if (error) throw error;
            toast.success('Meeting updated');
            setEditing(false);
            const chosen = isManager ? mailTo : [];
            await Promise.all([loadData(), chosen.length > 0 ? mailChosen(chosen) : null]);
        } catch (err: any) {
            toast.error(err.message || 'Could not update the meeting');
        } finally {
            setSavingEdit(false);
        }
    }

    const loadData = useCallback(async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/login'); return; }

            // Coming from the list, the meeting is already here: show it while the rest loads.
            const remembered = recallMeeting(user.id, String(params.id));
            if (remembered) {
                setMeeting((current: any) => current ?? remembered);
                setLoading(false);
            }

            // Ask for everything that does not depend on another answer at once.
            const db = supabase as any;
            const [
                { data: profile },
                { data: myMemberships },
                { data: meetingData, error: meetingError },
                { data: mpRows, error: peopleError },
                { data: attendanceData, error: attendanceError },
            ] = await Promise.all([
                db.from('profiles')
                    .select('id, name, email, role, executive_role, is_faculty, is_admin, avatar_url')
                    .eq('id', user.id)
                    .single(),
                db.from('committee_members').select('committee_id, committees:committee_id(name)').eq('user_id', user.id),
                db.from('meetings')
                    .select('*, creator:created_by(name, avatar_url), committee:committee_id(name)')
                    .eq('id', params.id)
                    .single(),
                db.from('meeting_participants')
                    .select(
                        `user_id, live_total_seconds, live_last_seen_at, profiles:user_id(${PERSON_COLUMNS})`,
                    )
                    .eq('meeting_id', params.id),
                db.from('meeting_attendance').select('*').eq('meeting_id', params.id),
            ]);
            setCurrentUser(profile);
            const manager = profile ? isAttendanceManager(profile) : false;
            setIsManager(manager);

            // Check if user is in editorial committee or is EC/faculty/admin
            const isEcFacultyAdmin = profile?.executive_role != null || profile?.is_faculty === true || profile?.is_admin === true;
            if (
                isEcFacultyAdmin ||
                (myMemberships || []).some((m: any) => String(m.committees?.name || '').toLowerCase().includes('editorial'))
            ) {
                setIsEditorial(true);
            }

            // PGRST116: no such meeting. Anything else is a connection problem.
            if (meetingError && meetingError.code !== 'PGRST116') throw meetingError;
            if (!meetingData) {
                toast.error('Meeting not found');
                router.push('/dashboard/meetings');
                return;
            }
            setMeeting(meetingData);
            setLoading(false);

            const onMeetingCommittee =
                !!meetingData.committee_id &&
                (myMemberships || []).some((m: any) => m.committee_id === meetingData.committee_id);
            const mayEdit = manager || meetingData.created_by === user.id || onMeetingCommittee;
            setCanEditMeeting(mayEdit);

            // Meeting creator can also manage attendance
            setIsManager(manager || meetingData.created_by === user.id);

            // Base invitee list (do not replace with only meeting_participants — that hid everyone who had not joined yet)
            let baseProfiles: any[] = [];

            if (meetingData.participants && meetingData.participants.length > 0) {
                // Invitees normally have a meeting_participants row already; only look up the ones that do not.
                const known = new Set((mpRows || []).filter((row: any) => row.profiles).map((row: any) => row.user_id));
                const missing = meetingData.participants.filter((id: string) => !known.has(id));
                if (missing.length > 0) {
                    const { data: profilesData } = await db.from('profiles').select(PERSON_COLUMNS).in('id', missing);
                    baseProfiles = profilesData || [];
                }
            } else if (meetingData.committee_id) {
                const { data: cmMembers } = await (supabase as any)
                    .from('committee_members')
                    .select(`profiles:user_id(${PERSON_COLUMNS})`)
                    .eq('committee_id', meetingData.committee_id);
                baseProfiles = (cmMembers || []).map((m: any) => m.profiles).filter(Boolean);
            } else if (['all_members', 'general'].includes(String(meetingData.audience_type || ''))) {
                const { data: fallbackProfiles } = await (supabase as any)
                    .from('profiles')
                    .select(PERSON_COLUMNS)
                    .order('name', { ascending: true })
                    .limit(200);
                baseProfiles = fallbackProfiles || [];
            }

            const byId = new Map<string, any>();
            for (const p of baseProfiles) {
                if (p?.id) byId.set(p.id, { ...p });
            }

            for (const row of mpRows || []) {
                const uid = String(row.user_id || '');
                const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                const liveTotal = typeof row.live_total_seconds === 'number' ? row.live_total_seconds : 0;
                const liveLast = row.live_last_seen_at ?? null;
                // Rows are created for all invitees at schedule time; only set "joined" after they enter /meet/[id].
                const joined_portal_room = liveLast != null || liveTotal > 0;
                const liveExtra = {
                    live_total_seconds: liveTotal,
                    live_last_seen_at: liveLast,
                    joined_portal_room,
                };
                if (uid && byId.has(uid)) {
                    byId.set(uid, { ...byId.get(uid), ...liveExtra });
                } else if (prof?.id) {
                    byId.set(prof.id, { ...prof, ...liveExtra });
                }
            }

            // Never show a half-loaded list: missing people would look absent.
            if (peopleError || attendanceError) throw peopleError || attendanceError;

            let participantProfiles = Array.from(byId.values());

            setAttendance(attendanceData || []);

            // Ensure all attendance users are represented in participants list
            const existingIds = new Set((participantProfiles || []).map((p: any) => p?.id).filter(Boolean));
            const attendanceIds = (attendanceData || []).map((a: any) => a.user_id).filter((id: any) => !!id && !existingIds.has(id));
            if (attendanceIds.length > 0) {
                const { data: attProfiles } = await (supabase as any)
                    .from('profiles')
                    .select(PERSON_COLUMNS)
                    .in('id', attendanceIds);
                participantProfiles = [...participantProfiles, ...(attProfiles || [])];
            }

            setParticipants(
                participantProfiles.filter(Boolean).map(({ committee_members, ...person }: any) => ({
                    ...person,
                    committeeName: (committee_members || []).map((m: any) => m.committees?.name).find(Boolean) || null,
                })),
            );
            setPeopleState('ready');
        } catch (err: any) {
            console.error('Error loading meeting detail:', err);
            toast.error('Failed to load meeting details');
            setPeopleState((current) => (current === 'ready' ? current : 'failed'));
        } finally {
            setLoading(false);
        }
    }, [params.id]);

    useEffect(() => { loadData(); }, [loadData]);

    // Pick up everyone's final time once the meeting ends.
    useEffect(() => {
        if (wasLive.current && !live) void loadData();
        wasLive.current = live;
    }, [live, loadData]);

    useEffect(() => {
        if (!canEditMeeting || !meeting || typeof window === 'undefined') return;
        const query = new URLSearchParams(window.location.search);
        if (query.get('edit') !== '1') return;
        openEdit(meeting);
        query.delete('edit');
        const next = query.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    }, [canEditMeeting, meeting]);

    const platformNames: Record<string, string> = {
        microsoft_teams: 'Microsoft Teams',
        google_meet: 'Google Meet',
        zoom: 'Zoom',
        internal_portal: 'Portal',
        other: 'Other',
    };

    if (loading) return <PortalLoadingScreen message="Loading meetings…" variant="home" />;

    const retry = (
        <div className="premium-panel rounded-2xl p-6 text-center shadow-md">
            <p className="mb-3 text-sm text-gray-600">Could not load everything. Check your connection.</p>
            <button
                type="button"
                onClick={() => {
                    setPeopleState('loading');
                    void loadData();
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
                Try again
            </button>
        </div>
    );

    if (!meeting) return peopleState === 'failed' ? <div className="mx-auto max-w-md px-4 py-16">{retry}</div> : null;

    const date = new Date(meeting.meeting_date);
    const isOnline = meeting.meeting_type === 'online';
    const joinedRoom = participants.some((p) => p.id === currentUser?.id && p.joined_portal_room);
    const showReport =
        meeting.status !== 'cancelled' &&
        (live || meeting.status === 'completed' || date.getTime() <= Date.now() || participants.some((p) => p.joined_portal_room));

    return (
        <div className="min-h-screen bg-mesh relative overflow-hidden">
            <div className="absolute top-20 left-10 w-72 h-72 bg-gradient-to-br from-indigo-400/10 to-purple-400/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-20 right-10 w-96 h-96 bg-gradient-to-br from-pink-400/8 to-violet-400/8 rounded-full blur-3xl pointer-events-none" />

            <PageHeader
                title={meeting.title}
                rightContent={
                    <button
                        onClick={() => router.push('/dashboard/meetings')}
                        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-indigo-600 transition-colors font-medium px-3 py-1.5 rounded-lg hover:bg-gray-50"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Meetings
                    </button>
                }
            />

            <div className="max-w-4xl mx-auto px-4 py-8 relative z-10">
                {/* Meeting Info Card */}
                <div className="premium-panel rounded-2xl p-6 mb-6 shadow-md">
                    {live && (
                        <div className="mb-4">
                            <LiveDot label={peopleInRoom > 0 ? `Live now · ${peopleInRoom} in the room` : 'Live now'} />
                        </div>
                    )}

                    {/* Type Badge + Title */}
                    <div className="flex items-center gap-3 mb-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm ${isOnline
                            ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
                            : 'bg-gradient-to-br from-emerald-500 to-green-600'
                            }`}>
                            {isOnline ? <Video className="w-5 h-5 text-white" /> : <MapPin className="w-5 h-5 text-white" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h2 className="text-xl font-bold text-gray-800">{meeting.title}</h2>
                            <span className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full mt-1 ${isOnline
                                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                                : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                                }`}>
                                {isOnline ? 'Online' : 'Offline'}
                            </span>
                        </div>
                        {canEditMeeting && !editing && (
                            <button
                                type="button"
                                onClick={() => openEdit(meeting)}
                                className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800 px-3 py-2 rounded-xl hover:bg-indigo-50"
                            >
                                <Pencil className="w-4 h-4" /> Edit
                            </button>
                        )}
                    </div>

                    {editing && (
                        <form
                            className="space-y-4 mb-5"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void saveEdit();
                            }}
                        >
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Title</label>
                                <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} required className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Description</label>
                                <textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} rows={2} className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Type</label>
                                <div className="flex gap-2">
                                    {(['online', 'offline'] as const).map((type) => (
                                        <button
                                            key={type}
                                            type="button"
                                            onClick={() => setEditType(type)}
                                            className={`flex-1 py-2 rounded-lg text-sm font-semibold ${editType === type ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                                        >
                                            {type === 'online' ? 'Online' : 'In-person'}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            {editType === 'online' && (
                                <MeetingPlaceChoice
                                    ownLink={editOwnLink}
                                    onOwnLink={setEditOwnLink}
                                    link={editLink}
                                    onLink={setEditLink}
                                    inputClass="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
                                    labelClass="block text-xs font-semibold text-gray-500 mb-1"
                                />
                            )}
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Venue{editType === 'offline' ? ' *' : ''}</label>
                                <input value={editLocation} onChange={(event) => setEditLocation(event.target.value)} required={editType === 'offline'} placeholder="Room or hall" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Date and time *</label>
                                    <input type="datetime-local" value={editWhen} onChange={(event) => setEditWhen(event.target.value)} required className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Duration (minutes) *</label>
                                    <input type="number" min={1} value={editDuration} onChange={(event) => setEditDuration(event.target.value)} required className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Agenda</label>
                                <textarea value={editAgenda} onChange={(event) => setEditAgenda(event.target.value)} rows={3} className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg" />
                            </div>
                            {isManager && peopleState === 'ready' && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500">Mail the new details to</p>
                                    <p className="mb-2 text-xs text-gray-500">Only the people you tick get a mail. Tick no one to save without mailing.</p>
                                    <ChooseMailPeople people={participants} chosen={mailTo} onChange={setMailTo} disabled={savingEdit} />
                                </div>
                            )}
                            <div className="flex gap-2">
                                <button type="submit" disabled={savingEdit} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
                                    {savingEdit ? 'Saving…' : mailTo.length ? `Save and mail ${peopleCount(mailTo.length)}` : 'Save changes'}
                                </button>
                                <button type="button" onClick={() => { setEditing(false); setMailTo([]); }} className="px-4 py-2 rounded-lg text-sm font-semibold bg-gray-100 text-gray-700">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {!editing && meeting.description && (
                        <p className="text-gray-600 text-sm mb-5 leading-relaxed">{meeting.description}</p>
                    )}

                    {!editing && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                        <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                            <Calendar className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                            <div>
                                <p className="text-xs text-gray-400">Date</p>
                                <p className="text-sm font-medium text-gray-700">
                                    {formatPortalDate(date)}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                            <Clock className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                            <div>
                                <p className="text-xs text-gray-400">Time &amp; Duration</p>
                                <p className="text-sm font-medium text-gray-700">
                                    {date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · {meeting.duration} min
                                </p>
                            </div>
                        </div>

                        {isOnline && (meeting.meeting_link || meeting.platform) && (
                            <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                                <Monitor className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                                <div>
                                    <p className="text-xs text-gray-400">Platform</p>
                                    <p className="text-sm font-medium text-gray-700">{platformNames[meeting.meeting_link ? linkPlatform(meeting.meeting_link) : meeting.platform] || meeting.platform}</p>
                                </div>
                            </div>
                        )}

                        {isOnline && meeting.meeting_link && (
                            <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                                <Link2 className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-xs text-gray-400">Meeting Link</p>
                                    <a
                                        href={meeting.meeting_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-sm font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 truncate"
                                    >
                                        {linkPlatform(meeting.meeting_link) === 'internal_portal' ? 'Join Meeting' : joinLabel(meeting.meeting_link)} <ExternalLink className="w-3 h-3 flex-shrink-0" />
                                    </a>
                                </div>
                            </div>
                        )}

                        {isOnline &&
                            meeting.live_session_elapsed_seconds != null &&
                            meeting.live_session_elapsed_seconds >= 0 && (
                                <div className="flex items-center gap-3 p-3 bg-violet-50/80 rounded-xl border border-violet-100 sm:col-span-2">
                                    <Clock className="w-4 h-4 text-violet-600 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-violet-600/90">Saved portal session time</p>
                                        <p className="text-sm font-semibold text-violet-900">
                                            {formatLiveSeconds(meeting.live_session_elapsed_seconds)}
                                        </p>
                                        {meeting.live_session_finalized_at && (
                                            <p className="text-[11px] text-violet-700/70 mt-0.5">
                                                Recorded{' '}
                                                {formatPortalDateTime(meeting.live_session_finalized_at)}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                        {meeting.location && (
                            <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                                <MapPin className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                                <div>
                                    <p className="text-xs text-gray-400">Venue</p>
                                    <p className="text-sm font-medium text-gray-700">{meeting.location}</p>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                            <Users className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                            <div>
                                <p className="text-xs text-gray-400">Participants</p>
                                <p className="text-sm font-medium text-gray-700">{peopleState === 'ready' ? `${participants.length} members` : '…'}</p>
                            </div>
                        </div>

                        {meeting.committee?.name && (
                            <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl">
                                <Globe className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                                <div>
                                    <p className="text-xs text-gray-400">Committee</p>
                                    <p className="text-sm font-medium text-gray-700">{meeting.committee.name}</p>
                                </div>
                            </div>
                        )}
                    </div>}

                    {!editing && meeting.status !== 'cancelled' && (
                        <div className="mb-5">
                            <AddToCalendar
                                path={`/dashboard/meetings/${meeting.id}`}
                                entry={{
                                    id: meeting.id,
                                    title: meeting.title,
                                    start: meeting.meeting_date,
                                    duration: meeting.duration,
                                    location: isOnline ? meeting.meeting_link || 'Online' : meeting.location,
                                    details: [meeting.description, meeting.agenda].filter(Boolean).join('\n\n'),
                                }}
                            />
                        </div>
                    )}

                    {!editing && meeting.agenda && (
                        <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100">
                            <div className="flex items-center gap-2 mb-2">
                                <FileText className="w-4 h-4 text-indigo-500" />
                                <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">Agenda</p>
                            </div>
                            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{meeting.agenda}</p>
                        </div>
                    )}

                    {isManager && !editing && !choosingMail && (
                        <button
                            type="button"
                            onClick={() => { setMailTo([]); setChoosingMail(true); }}
                            disabled={resendingInvites || peopleState !== 'ready'}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 mb-3"
                        >
                            {resendingInvites ? (
                                <><Loader2 className="w-4 h-4 animate-spin" /> Sending mail…</>
                            ) : (
                                <><Mail className="w-4 h-4" /> Send invitation mail again</>
                            )}
                        </button>
                    )}

                    {isManager && !editing && choosingMail && (
                        <div className="mb-4">
                            <p className="mb-2 text-sm font-semibold text-gray-800">Who should get the invitation mail?</p>
                            <ChooseMailPeople people={participants} chosen={mailTo} onChange={setMailTo} disabled={resendingInvites} />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => void mailChosen(mailTo)}
                                    disabled={resendingInvites || mailTo.length === 0}
                                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    {resendingInvites ? (
                                        <><Loader2 className="h-4 w-4 animate-spin" /> Sending mail…</>
                                    ) : (
                                        <><Mail className="h-4 w-4" /> {mailTo.length ? `Send mail to ${peopleCount(mailTo.length)}` : 'Choose people first'}</>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setChoosingMail(false); setMailTo([]); }}
                                    disabled={resendingInvites}
                                    className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {mailedNames.length > 0 && !editing && (
                        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                            <span className="font-semibold">Mail sent to {peopleCount(mailedNames.length)}:</span> {mailedNames.join(', ')}
                        </p>
                    )}

                    {/* Invite extra people by Email */}
                    <InviteByEmail meetingId={meeting.id} />
                </div>

                {peopleState === 'failed' && retry}
                {peopleState === 'loading' && (
                    <div role="status" className="premium-panel flex items-center gap-2 rounded-2xl p-6 text-sm text-gray-500 shadow-md">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading attendance and report…
                    </div>
                )}

                {peopleState === 'ready' && (<>
                {/* Attendance Section */}
                <AttendanceSection
                    meeting={meeting}
                    currentUser={currentUser}
                    attendance={attendance}
                    participants={participants}
                    isManager={isManager}
                    onRefresh={loadData}
                />

                {showReport && (
                    <MeetingReport
                        meeting={meeting}
                        participants={participants}
                        attendance={attendance}
                        currentUserId={currentUser?.id}
                        isManager={isManager}
                        live={live}
                        version={reportVersion}
                    />
                )}

                {/* Attendee feedback + mail */}
                <MeetingFeedback
                    meetingId={meeting.id}
                    meetingTitle={meeting.title}
                    currentUser={currentUser}
                    attendance={attendance}
                    joinedRoom={joinedRoom}
                    isManager={isManager}
                    onSaved={refreshReport}
                />

                {/* Minutes of Meeting */}
                <MeetingMinutes
                    meeting={meeting}
                    participants={participants}
                    canEdit={isEditorial}
                    onSaved={refreshReport}
                />
                </>)}
            </div>
        </div>
    );
}

function InviteByEmail({ meetingId }: { meetingId: string }) {
    const [emails, setEmails] = useState<string[]>(['']);
    const [sending, setSending] = useState(false);
    const [showForm, setShowForm] = useState(false);

    function addEmail() { setEmails(prev => [...prev, '']); }
    function removeEmail(idx: number) { setEmails(prev => prev.filter((_, i) => i !== idx)); }
    function updateEmail(idx: number, val: string) { setEmails(prev => prev.map((e, i) => i === idx ? val : e)); }

    async function sendInvites() {
        const valid = emails.filter(e => e.trim() && e.includes('@'));
        if (valid.length === 0) { toast.error('Enter at least one valid email'); return; }
        setSending(true);
        try {
            const res = await fetch('/api/meetings/send-invites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ meetingId, customEmails: valid }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to send');
            toast.success(data.message);
            setEmails(['']);
            setShowForm(false);
        } catch (err: any) { toast.error(err.message); }
        finally { setSending(false); }
    }

    return (
        <div className="mt-4">
            {!showForm ? (
                <button onClick={() => setShowForm(true)}
                    className="flex items-center gap-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-3 py-2 rounded-lg hover:bg-indigo-50 transition">
                    <Mail className="w-4 h-4" /> Invite by Email
                </button>
            ) : (
                <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100">
                    <div className="flex items-center justify-between mb-3">
                        <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide flex items-center gap-1.5">
                            <Mail className="w-4 h-4" /> Send Meeting Invite
                        </p>
                        <button onClick={() => { setShowForm(false); setEmails(['']); }} className="text-gray-400 hover:text-gray-600">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="space-y-2 mb-3">
                        {emails.map((email, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                                <input type="email" value={email} onChange={e => updateEmail(idx, e.target.value)}
                                    placeholder="email@example.com"
                                    className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-indigo-300 bg-white" />
                                {emails.length > 1 && (
                                    <button onClick={() => removeEmail(idx)} className="text-red-400 hover:text-red-600 p-1">
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={addEmail} className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium">
                            <Plus className="w-3.5 h-3.5" /> Add another
                        </button>
                        <div className="flex-1" />
                        <button onClick={sendInvites} disabled={sending}
                            className="flex items-center gap-1.5 bg-indigo-600 text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50">
                            {sending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending...</> : <><Send className="w-3.5 h-3.5" /> Send Invites</>}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
