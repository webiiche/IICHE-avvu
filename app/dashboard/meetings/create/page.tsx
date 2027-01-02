'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Video, MapPin, Copy, Calendar, Link as LinkIcon, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { nanoid } from 'nanoid';
import { readPastedLink } from '@/lib/meeting-link';
import MeetingPlaceChoice from '@/components/meetings/MeetingPlaceChoice';

/** `datetime-local` value for min= (user's local clock, minute precision). */
function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CreateMeetingPage() {
  const [committees, setCommittees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [meetingType, setMeetingType] = useState('online');
  const [ownLink, setOwnLink] = useState(false);
  const [pastedLink, setPastedLink] = useState('');
  const [audienceType, setAudienceType] = useState<'all_members' | 'executive_committee' | 'heads_only' | 'coheads_only' | 'specific_committee' | 'general' | 'custom'>('custom');
  const [requireApproval, setRequireApproval] = useState(false);
  const [inviteFaculty, setInviteFaculty] = useState(false);
  const [createdLink, setCreatedLink] = useState('');
  const [minMeetingDateTime, setMinMeetingDateTime] = useState('');
  const [directory, setDirectory] = useState<
    { id: string; name: string; wing: string | null; position: string | null; executiveRole: string | null; society: string | null }[]
  >([]);
  const [canPickCustom, setCanPickCustom] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberCategory, setMemberCategory] = useState('all');
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());
  const router = useRouter();

  // Stable room slug for this form — sent to API so this URL is exactly what gets saved and shared.
  const portalRoomId = useMemo(() => nanoid(), []);
  const portalMeetingLink =
    typeof window !== 'undefined' && meetingType === 'online'
      ? `${window.location.origin}/meet/${portalRoomId}`
      : '';
  const supabase = createClient();

  useEffect(() => { fetchCommittees(); void fetchDirectory(); }, []);
  useEffect(() => {
    setMinMeetingDateTime(toDatetimeLocalValue(new Date()));
  }, []);

  async function fetchCommittees() {
    const { data } = await supabase.from('committees').select('id, name').eq('active', true).order('name');
    setCommittees(data || []);
  }

  async function fetchDirectory() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: profiles }, { data: memberships }, { data: me }] = await Promise.all([
      supabase.from('profiles').select('id, name, executive_role, society').order('name'),
      supabase.from('committee_members').select('user_id, position, committees(name)'),
      supabase.from('profiles').select('is_admin, role').eq('id', user.id).single(),
    ]);
    const byUser = new Map<string, { wing: string | null; position: string | null }>();
    for (const m of (memberships || []) as any[]) {
      const c = Array.isArray(m.committees) ? m.committees[0] : m.committees;
      if (!byUser.has(m.user_id)) byUser.set(m.user_id, { wing: c?.name || null, position: m.position || null });
    }
    setDirectory(
      ((profiles || []) as any[]).map((p) => ({
        id: String(p.id),
        name: String(p.name || 'Member'),
        wing: byUser.get(p.id)?.wing || null,
        position: byUser.get(p.id)?.position || null,
        executiveRole: p.executive_role || null,
        society: p.society || null,
      })),
    );
    const isAdmin = !!me?.is_admin || me?.role === 'super_admin' || me?.role === 'secretary';
    setCanPickCustom(isAdmin);
    if (!isAdmin) setAudienceType((prev) => (prev === 'custom' ? 'general' : prev));
  }

  /** Society decides Executive (AIChE) vs Associate (IIChE) - see lib/chapter.ts. */
  function isExecutive(m: { society: string | null }) {
    return m.society === 'aiche';
  }

  function matchesCategory(
    m: { wing: string | null; society: string | null; executiveRole: string | null },
    category: string,
  ) {
    if (category === 'all') return true;
    if (category === 'office_bearers') return !!m.executiveRole;
    if (category === 'all_executives') return isExecutive(m);
    if (category === 'all_associates') return !isExecutive(m);
    if (category.startsWith('wing_exec:')) return m.wing === category.slice('wing_exec:'.length) && isExecutive(m);
    if (category.startsWith('wing:')) return m.wing === category.slice('wing:'.length);
    return true;
  }

  const visibleDirectory = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return directory.filter((m) => {
      if (!matchesCategory(m, memberCategory)) return false;
      if (!q) return true;
      const societyWord = m.society === 'aiche' ? 'executive' : 'associate';
      return `${m.name} ${m.wing || ''} ${m.position || ''} ${m.executiveRole || ''} ${societyWord}`.toLowerCase().includes(q);
    });
  }, [directory, memberSearch, memberCategory]);

  function togglePicked(id: string, checked: boolean) {
    setPickedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function selectAllVisible() {
    setPickedIds((prev) => {
      const next = new Set(prev);
      visibleDirectory.forEach((m) => next.add(m.id));
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);

    const meetingDateRaw = (formData.get('meeting_date') as string)?.trim();
    const meetingInstant = meetingDateRaw ? new Date(meetingDateRaw) : null;
    if (!meetingInstant || Number.isNaN(meetingInstant.getTime())) {
      toast.error('Please choose a valid date and time');
      setLoading(false);
      return;
    }
    // Send UTC instant so server validation matches the user's local choice (fixes "today" when API runs in UTC).
    if (meetingInstant.getTime() <= Date.now()) {
      toast.error('Meeting time must be in the future');
      setLoading(false);
      return;
    }

    const duration = parseInt(String(formData.get('duration') ?? ''), 10);
    if (!Number.isFinite(duration) || duration <= 0) {
      toast.error('Enter a valid duration in minutes');
      setLoading(false);
      return;
    }

    const requestBody: Record<string, any> = {
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || undefined,
      meeting_type: meetingType as 'online' | 'offline',
      meeting_date: meetingInstant.toISOString(),
      duration,
      agenda: (formData.get('agenda') as string) || undefined,
      audience_type: audienceType,
      access_type: audienceType === 'general' ? 'general' : 'invite_only',
      require_approval: audienceType === 'general' && !(meetingType === 'online' && ownLink) ? requireApproval : false,
      invite_faculty: inviteFaculty,
    };

    if (meetingType === 'offline') {
      requestBody.location = formData.get('location') as string;
    }

    if (audienceType === 'specific_committee') {
      requestBody.committee_id = formData.get('committee_id') as string;
    }

    if (audienceType === 'custom') {
      if (pickedIds.size === 0) {
        toast.error('Select at least one participant');
        setLoading(false);
        return;
      }
      requestBody.participant_ids = [...pickedIds];
    }

    if (meetingType === 'online') {
      requestBody.room_id = portalRoomId;
      if (ownLink) {
        const pasted = readPastedLink(pastedLink);
        if ('error' in pasted) {
          toast.error(pasted.error);
          setLoading(false);
          return;
        }
        requestBody.external_link = pasted.link;
      }
    }

    try {
      const res = await fetch('/api/meetings/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Failed to create meeting');
        setLoading(false);
        return;
      }

      const finalLink =
        typeof data.meeting_link === 'string' && data.meeting_link.length > 0
          ? data.meeting_link
          : meetingType === 'online' && typeof window !== 'undefined' && data.room_id
            ? `${window.location.origin}/meet/${data.room_id}`
            : '';
      if (finalLink) {
        setCreatedLink(finalLink);
        try {
          await navigator.clipboard.writeText(finalLink);
        } catch {
          /* clipboard may not be available */
        }
        toast.success('Meeting scheduled! Link copied. Invitations emailed.');
      } else {
        toast.success('Meeting scheduled! Invitations emailed with time and place.');
      }

      setLoading(false);
      setTimeout(() => router.push('/dashboard/meetings'), 2000);
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
      setLoading(false);
    }
  }

  const inputClass = "premium-input w-full rounded-xl px-4 py-2.5 text-sm";
  const labelClass = "block text-sm font-semibold text-gray-700 mb-1.5";

  return (
    <div className="min-h-screen bg-mesh py-8 px-4 relative overflow-hidden">
      <div className="absolute top-20 left-10 w-72 h-72 bg-gradient-to-br from-indigo-400/10 to-purple-400/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-gradient-to-br from-pink-400/8 to-violet-400/8 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-2xl mx-auto relative z-10">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-6">
          <Link href="/dashboard/meetings" className="text-gray-400 hover:text-indigo-600 transition"><ArrowLeft className="w-5 h-5" /></Link>
          <h1 className="text-2xl font-extrabold text-gradient tracking-tight">Schedule Meeting</h1>
        </motion.div>

        {createdLink && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="premium-panel rounded-2xl p-5 mb-6 border-l-4 border-emerald-500">
            <p className="text-sm font-semibold text-emerald-700 mb-2">Meeting created! Share this link:</p>
            <div className="flex items-center gap-2">
              <input type="text" readOnly value={createdLink} className="flex-1 bg-gray-50 rounded-xl px-3 py-2 text-sm text-gray-700" />
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { navigator.clipboard.writeText(createdLink); toast.success('Copied'); }}
                className="btn-gradient-green px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1"><Copy className="w-4 h-4" /> Copy</motion.button>
            </div>
          </motion.div>
        )}

        <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          onSubmit={handleSubmit} className="premium-panel rounded-2xl shadow-md overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
          <div className="p-6 space-y-5">
            <div>
              <label className={labelClass}>Meeting Title</label>
              <input type="text" name="title" required placeholder="e.g., Weekly Sync" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Description</label>
              <textarea name="description" rows={2} placeholder="Optional description..." className={inputClass} />
            </div>

            {/* Meeting Type Toggle */}
            <div>
              <label className={labelClass}>Meeting Type</label>
              <div className="flex gap-3">
                {[{ val: 'online', icon: Video, label: 'Online' }, { val: 'offline', icon: MapPin, label: 'In-Person' }].map(t => (
                  <button key={t.val} type="button" onClick={() => setMeetingType(t.val)}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all ${meetingType === t.val ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg' : 'glass text-gray-600 hover:shadow-md'}`}>
                    <t.icon className="w-4 h-4" /> {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Animated field transitions */}
            <AnimatePresence mode="wait">
              {meetingType === 'online' ? (
                <motion.div
                  key="online-fields"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="space-y-5 overflow-hidden"
                >
                  <MeetingPlaceChoice
                    ownLink={ownLink}
                    onOwnLink={setOwnLink}
                    link={pastedLink}
                    onLink={setPastedLink}
                    inputClass={inputClass}
                    labelClass={labelClass}
                  />
                  {!ownLink && <div>
                    <label className={labelClass}>Your meeting link (saved when you schedule)</label>
                    <p className="text-xs text-gray-500 mb-1.5">
                      Copy and share after scheduling, or use the success banner — this is the exact room URL stored for your meeting.
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-400" />
                        <input
                          type="text"
                          readOnly
                          value={portalMeetingLink}
                          className={`${inputClass} pl-9 bg-indigo-50/60 text-indigo-700 cursor-default`}
                          aria-label="Portal meeting URL"
                        />
                      </div>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          if (!portalMeetingLink) return;
                          void navigator.clipboard.writeText(portalMeetingLink);
                          toast.success('Link copied!');
                        }}
                        className="px-3 py-2.5 rounded-xl bg-indigo-100 text-indigo-600 hover:bg-indigo-200 transition-colors"
                      >
                        <Copy className="w-4 h-4" />
                      </motion.button>
                    </div>
                  </div>}
                </motion.div>
              ) : (
                <motion.div
                  key="offline-fields"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="space-y-5 overflow-hidden"
                >
                  <div>
                    <label className={labelClass}>Location</label>
                    <input type="text" name="location" required placeholder="e.g., Main Auditorium" className={inputClass} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Date & Time</label>
                <input
                  type="datetime-local"
                  name="meeting_date"
                  required
                  min={minMeetingDateTime || undefined}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Duration (min)</label>
                <input type="number" name="duration" defaultValue="60" required className={inputClass} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Agenda (optional)</label>
              <textarea name="agenda" rows={3} placeholder="Topics to discuss..." className={inputClass} />
            </div>

            <div>
              <label className={labelClass}>Invite</label>
              <select value={audienceType} onChange={e => setAudienceType(e.target.value as any)} className={inputClass}>
                {canPickCustom && <option value="custom">Choose participants…</option>}
                <option value="general">General (Anyone with link)</option>
              </select>
              <p className="text-xs text-gray-500 mt-1.5">
                Invitees receive an email with the date, time{meetingType === 'offline' ? ', and place' : ', and join link'}.
              </p>
            </div>

            {audienceType === 'custom' && canPickCustom && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search by name, wing or role..."
                    className={`${inputClass} pl-9`}
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={memberCategory}
                    onChange={(e) => setMemberCategory(e.target.value)}
                    className={`${inputClass} flex-1 min-w-0`}
                  >
                    <option value="all">All members</option>
                    <optgroup label="Presets">
                      <option value="office_bearers">Office bearers</option>
                      <option value="all_executives">All executives</option>
                      <option value="all_associates">All associates</option>
                    </optgroup>
                    <optgroup label="Wings">
                      {committees.flatMap((c) => [
                        <option key={`${c.id}-all`} value={`wing:${c.name}`}>{c.name} - all members</option>,
                        <option key={`${c.id}-exec`} value={`wing_exec:${c.name}`}>{c.name} - only executives</option>,
                      ])}
                    </optgroup>
                  </select>
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 whitespace-nowrap"
                  >
                    Select all shown
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto rounded-lg bg-white/80 border border-gray-100">
                  {visibleDirectory.length === 0 ? (
                    <p className="text-center text-xs text-gray-400 py-6">No members match.</p>
                  ) : (
                    visibleDirectory.map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-3 px-3 py-2 border-b border-gray-100 last:border-0 cursor-pointer hover:bg-indigo-50/60"
                      >
                        <input
                          type="checkbox"
                          checked={pickedIds.has(m.id)}
                          onChange={(e) => togglePicked(m.id, e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-indigo-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-gray-900 truncate">{m.name}</span>
                          <span className="block text-[11px] text-gray-500 truncate">
                            {[m.wing, m.society === 'aiche' ? 'Executive' : 'Associate', m.executiveRole?.replace('_', ' ')]
                              .filter(Boolean)
                              .join(' · ') || 'Member'}
                          </span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-indigo-700">{pickedIds.size} selected</span>
                  {pickedIds.size > 0 && (
                    <button type="button" onClick={() => setPickedIds(new Set())} className="text-gray-500 underline">
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className={labelClass}>Send invite to faculties</label>
              <div className="flex gap-3">
                {[
                  { val: true, label: 'Yes' },
                  { val: false, label: 'No' },
                ].map((choice) => (
                  <button
                    key={String(choice.val)}
                    type="button"
                    onClick={() => setInviteFaculty(choice.val)}
                    className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all ${
                      inviteFaculty === choice.val
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg'
                        : 'glass text-gray-600 hover:shadow-md'
                    }`}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                {inviteFaculty
                  ? 'Faculty coordinators will be added to this meeting and emailed the details.'
                  : 'Faculties will not be invited unless you choose Yes.'}
              </p>
            </div>

            {audienceType === 'general' && meetingType === 'online' && !ownLink && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
                <input
                  type="checkbox"
                  id="requireApproval"
                  checked={requireApproval}
                  onChange={e => setRequireApproval(e.target.checked)}
                  className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="requireApproval" className="text-sm text-amber-800">
                  Require approval for guests only — anyone signed into the portal joins immediately; organizer, EC, faculty, or admins approve guest requests in the meeting Approvals panel
                </label>
              </div>
            )}

            {audienceType === 'specific_committee' && (
              <div>
                <label className={labelClass}>Select Committee</label>
                <select name="committee_id" required className={inputClass}>
                  <option value="">Choose...</option>
                  {committees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}

            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading}
              className="w-full btn-gradient-purple py-3 rounded-xl font-semibold text-sm shadow-lg shadow-purple-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
              <Calendar className="w-4 h-4" /> {loading ? 'Scheduling...' : 'Schedule Meeting'}
            </motion.button>
          </div>
        </motion.form>
      </div>
    </div>
  );
}
