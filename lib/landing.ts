import { createClient } from '@supabase/supabase-js';
import { wingRoleLabel } from '@/lib/chapter';
import { formAllowsPublicAccess } from '@/lib/form-public-access';
import { isFormBeforeStart, isFormPastDeadline } from '@/lib/form-access';
import { eventDayKeys, istDayKey } from '@/lib/portal-date';
import { prizeText } from '@/lib/prize';
import { photoSources } from '@/lib/profile-photo';
import { isCurrentOfficePost, officePostLabel, EXECUTIVE_OFFICE_OPTIONS } from '@/lib/user-approval';
import { posterPaths } from '@/lib/event-posters';

export type LandingEvent = {
  id: string;
  title: string;
  about: string;
  wing: string | null;
  start: string;
  end: string | null;
  duration: string | null;
  location: string | null;
  fee: string | null;
  /** Ready to show: "Prizes worth ₹5000". */
  prize: string | null;
  posters: string[];
  formId: string | null;
};
export type LandingPerson = { id: string; name: string; role: string; photos: string[] };
export type LandingWing = { id: string; name: string; about: string; members: LandingPerson[] };
export type LandingSlide = { id: string; src: string; title: string; text: string; href: string | null };
export type LandingData = {
  upcoming: LandingEvent[];
  past: LandingEvent[];
  slides: LandingSlide[];
  office: LandingPerson[];
  wings: LandingWing[];
  people: number;
  forms: { id: string; title: string }[];
};

type Row = Record<string, any>;

/** Some past events carry notes for the chapter ("Event row restored on…"). Those are not for visitors. */
export function publicAbout(text: string | null | undefined): string {
  const plain = String(text ?? '').replace(/\s+/g, ' ').trim();
  const note = plain.search(/\bEvent row restored\b/i);
  return note < 0 ? plain : '';
}

/** "Free", "₹100", "₹375 per team". */
export function feeText(raw: string | null | undefined): string | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  if (/^(0+|free|nil|no)$/i.test(text)) return 'Free entry';
  return /^\d/.test(text) ? `₹${text}` : text;
}

/** Only links to this site or to https pages. */
export function safeLink(raw: string | null | undefined): string | null {
  const link = String(raw ?? '').trim();
  return /^\/(?!\/)/.test(link) || /^https:\/\//i.test(link) ? link : null;
}

/** Upcoming first to start, and past ones latest first. An event that is on today is still upcoming. */
export function splitEvents<T extends { start: string; end: string | null }>(events: T[], today: string): { upcoming: T[]; past: T[] } {
  const last = (event: T) => eventDayKeys(event.start, event.end).at(-1) ?? istDayKey(event.start);
  const byStart = [...events].sort((a, b) => a.start.localeCompare(b.start));
  return { upcoming: byStart.filter((event) => last(event) >= today), past: byStart.filter((event) => last(event) < today).reverse() };
}

const EMPTY: LandingData = { upcoming: [], past: [], slides: [], office: [], wings: [], people: 0, forms: [] };

/**
 * Everything the public website shows, read as a visitor who is not signed in, so nothing private can
 * appear. Each page keeps the result for five minutes for everyone, whatever the number of visitors.
 */
export async function loadLanding(): Promise<LandingData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return EMPTY;
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const file = (bucket: string, path: string) => (/^https?:/.test(path) ? path : db.storage.from(bucket).getPublicUrl(path).data.publicUrl);

  const answers = await Promise.all([
    db.from('events').select('id, title, description, event_date, date, end_date, event_duration, location, registration_fee, prize, poster_url, poster_status, status, committee:committees(name)').in('status', ['active', 'in_progress', 'completed']),
    db.from('forms').select('id, title, event_id, form_type, show_on_homepage, settings').eq('is_active', true),
    db.from('homepage_slideshow').select('id, photo_url, title, description, link_url').eq('is_active', true).eq('approval_status', 'approved').order('display_order').limit(40),
    db.from('committees').select('id, name, description').eq('type', 'regular').eq('active', true).order('name'),
    db.from('committee_members').select('committee_id, position, member:profiles!committee_members_user_id_fkey(id, name, avatar_url, profile_photo, approved, is_active)'),
    db.from('profiles').select('id, name, avatar_url, profile_photo, executive_role').eq('approved', true).not('executive_role', 'is', null),
  ]);
  const failed = answers.find((answer) => answer.error);
  if (failed) {
    console.error('[landing] could not load:', failed.error?.message);
    // While the site is being built, go on with an empty page. Later, an error keeps the last good page.
    if (process.env.NEXT_PHASE === 'phase-production-build' || process.env.NODE_ENV === 'development') return EMPTY;
    throw new Error('The home page data could not be loaded');
  }
  const [events, forms, slides, committees, memberships, officers] = answers.map((answer) => (answer.data ?? []) as Row[]);

  const open = forms.filter((form) => formAllowsPublicAccess(form.settings) && !isFormBeforeStart(form.settings) && !isFormPastDeadline(form.settings));
  const person = (row: Row, role: string): LandingPerson => ({
    id: row.id,
    name: String(row.name ?? '').trim(),
    role,
    photos: photoSources(row.avatar_url, row.profile_photo, file),
  });

  const list = events
    .filter((event) => event.event_date || event.date)
    .map((event): LandingEvent & { done: boolean } => ({
      id: event.id,
      title: String(event.title ?? '').trim(),
      about: publicAbout(event.description),
      wing: event.committee?.name ?? null,
      start: event.event_date || event.date,
      end: event.end_date,
      duration: event.event_duration,
      location: String(event.location ?? '').trim() || null,
      fee: feeText(event.registration_fee),
      prize: prizeText(event.prize),
      posters: !event.poster_status || event.poster_status === 'approved' ? posterPaths(event.poster_url).map((path) => file('event-documents', path)) : [],
      formId: open.find((form) => form.form_type === 'event_registration' && form.event_id === event.id)?.id ?? null,
      done: event.status === 'completed',
    }));
  const { upcoming, past } = splitEvents(list, istDayKey(new Date()));

  const wings = committees.map((wing): LandingWing => ({
    id: wing.id,
    name: wing.name,
    about: String(wing.description ?? ''),
    members: memberships
      .filter((row) => row.committee_id === wing.id && row.member?.approved && row.member.is_active !== false && row.member.name)
      .map((row) => person(row.member, wingRoleLabel(row.position)))
      .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name)),
  }));
  const posts = EXECUTIVE_OFFICE_OPTIONS.map((option) => option.value as string);
  const office = officers
    .filter((row) => isCurrentOfficePost(row.executive_role))
    .sort((a, b) => posts.indexOf(a.executive_role) - posts.indexOf(b.executive_role))
    .map((row) => person(row, officePostLabel(row.executive_role)));

  return {
    upcoming: upcoming.filter((event) => !event.done),
    past: [...upcoming.filter((event) => event.done), ...past],
    slides: slides.map((slide) => ({ id: slide.id, src: file('slideshow-photos', slide.photo_url), title: slide.title ?? '', text: slide.description ?? '', href: safeLink(slide.link_url) })),
    office,
    wings,
    people: new Set([...office, ...wings.flatMap((wing) => wing.members)].map((member) => member.id)).size,
    forms: open.filter((form) => form.show_on_homepage).map((form) => ({ id: form.id, title: String(form.title ?? '').trim() })),
  };
}
