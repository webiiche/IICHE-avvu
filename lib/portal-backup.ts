import type * as XLSXType from 'xlsx';

type Xlsx = typeof XLSXType;
export type BackupRow = Record<string, unknown>;
export type BackupData = Record<string, BackupRow[]>;

/**
 * Tables in the admin backup, with the column used to read them page by page.
 * Left out on purpose: private chats, who voted for whom in elections, notifications, and anything holding
 * login keys or link tokens (push_subscriptions, outlook_mail_connections, event_photo_shares).
 */
export const BACKUP_TABLES: Record<string, string> = {
  profiles: 'id', member_birth_dates: 'user_id', committees: 'id', committee_members: 'id', committee_documents: 'id',
  forms: 'id', form_responses: 'id', form_payments: 'id',
  tournament_settings: 'id', kickoff_teams: 'id', kickoff_players: 'id', kickoff_matches: 'id', kickoff_goals: 'id',
  kickoff_match_squads: 'id', kickoff_match_lineups: 'id', kickoff_referees: 'user_id',
  smashoff_settings: 'id', smashoff_players: 'id', smashoff_matches: 'id', smashoff_umpires: 'user_id',
  events: 'id', event_proposals: 'id', event_review_notes: 'event_id', event_participants: 'id', event_participant_groups: 'id',
  event_participant_email_sends: 'id', event_attendance_managers: 'id', event_tasks: 'id', event_reports: 'id', event_posters: 'id', event_photos: 'id',
  meetings: 'id', meeting_participants: 'id', meeting_attendance: 'id', meeting_minutes: 'id', meeting_feedback: 'id',
  statement_of_accounts: 'id', documents: 'id', document_folders: 'id', chapter_notices: 'id', news_posts: 'id',
  task_assignments: 'id', task_updates: 'id', task_documents: 'id', ec_approvals: 'id', ec_elections: 'id', ec_election_contestants: 'id',
  hiring_settings: 'id', hiring_positions: 'id', hiring_questions: 'id', hiring_applications: 'id', hiring_editors: 'user_id',
  gallery_albums: 'id', gallery_photos: 'id', homepage_slideshow: 'id', logo_settings: 'id', workflow_config: 'id', christmas_gifts: 'id',
};

const SECRET_COLUMN = /(^|_)(token|secret|password|otp)(_|$)|_enc$/i;

/** Never lets a login key or token into the file, also when a column is added later. */
export function withoutSecrets(row: BackupRow): BackupRow {
  return Object.fromEntries(Object.entries(row).filter(([key]) => key === 'must_change_password' || !SECRET_COLUMN.test(key)));
}

const CELL_LIMIT = 32000; // Excel allows 32,767 letters in a cell.

function cell(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > CELL_LIMIT ? `${text.slice(0, CELL_LIMIT)}… (the full text is in the data folder)` : text;
}

/** Excel sheet names: at most 31 letters, no \ / ? * [ ] : and no two the same. */
export function sheetName(wanted: string, used: Set<string>): string {
  const base = wanted.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet';
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${base.slice(0, 31 - ` ${n}`.length)} ${n}`;
  used.add(name.toLowerCase());
  return name;
}

/** One table with a column for each question, for a form's responses. */
export function responseTable(form: BackupRow, responses: BackupRow[]): unknown[][] {
  const labels = new Set<string>();
  for (const f of Array.isArray(form.fields) ? (form.fields as { label?: string; field_type?: string }[]) : []) {
    if (f.label && f.field_type !== 'password') labels.add(f.label);
  }
  const answers = responses.map((r) => (r.responses && typeof r.responses === 'object' ? (r.responses as BackupRow) : {}));
  for (const a of answers) for (const key of Object.keys(a)) labels.add(key);
  const head = [...labels];
  return [['Sent at', ...head], ...responses.map((r, i) => [r.submitted_at || r.created_at, ...head.map((k) => answers[i][k])])];
}

export function buildWorkbook(XLSX: Xlsx, data: BackupData): Uint8Array {
  const book = XLSX.utils.book_new();
  const used = new Set<string>();
  const add = (name: string, rows: unknown[][]) =>
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows.map((r) => r.map(cell))), sheetName(name, used));

  add('Contents', [['Table', 'Rows'], ...Object.entries(data).map(([name, rows]) => [name, rows.length])]);
  for (const form of data.forms || []) {
    const mine = (data.form_responses || []).filter((r) => r.form_id === form.id);
    if (mine.length) add(`Form ${form.title || ''}`, responseTable(form, mine));
  }
  for (const [name, rows] of Object.entries(data)) {
    if (!rows.length) continue;
    const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    add(name, [columns, ...rows.map((r) => columns.map((c) => r[c]))]);
  }
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true }));
}

/** A zip with one Excel file to read, and the exact data of every table to restore from. */
export function buildBackupZip(XLSX: Xlsx, data: BackupData, savedAt: string): Uint8Array {
  const text = new TextEncoder();
  const zip = XLSX.CFB.utils.cfb_new();
  const add = (path: string, content: Uint8Array) => XLSX.CFB.utils.cfb_add(zip, path, content);
  add('/portal-backup.xlsx', buildWorkbook(XLSX, data));
  add('/READ ME.txt', text.encode(
    `Portal backup saved at ${savedAt}\r\n\r\nportal-backup.xlsx: open this to read everything.\r\ndata folder: the exact data of each table, for putting it back.\r\n\r\n`
    + 'Private: this has phone numbers, emails and payments. Do not share it or put it on GitHub.\r\n'
    + 'Not included: photos and uploaded files, passwords, private chats, election votes and game scores.\r\n',
  ));
  for (const [name, rows] of Object.entries(data)) add(`/data/${name}.json`, text.encode(JSON.stringify(rows, null, 1)));
  return new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true } as never) as ArrayLike<number>);
}
