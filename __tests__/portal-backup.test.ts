import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { BACKUP_TABLES, buildBackupZip, buildWorkbook, sheetName, withoutSecrets } from '@/lib/portal-backup';

const long = 'x'.repeat(40000);
const data = {
  forms: [{ id: 'f1', title: "Smash Off' 26: girls/singles and more words", fields: [{ label: 'Name' }, { label: 'Password', field_type: 'password' }] }, { id: 'f2', title: 'Empty', fields: null }],
  form_responses: [{ id: 'r1', form_id: 'f1', submitted_at: '2026-12-27', responses: { Name: '=1+1 Priya ₹', __payment: { id: 'p' } } }],
  events: [{ id: 'e', description: long }],
  smashoff_matches: [],
};

describe('portal backup', () => {
  it('leaves out private chats, votes and login keys', () => {
    for (const t of ['direct_messages', 'group_messages', 'ec_election_votes', 'push_subscriptions', 'outlook_mail_connections', 'event_photo_shares']) {
      expect(BACKUP_TABLES).not.toHaveProperty(t);
    }
    expect(withoutSecrets({ id: 1, access_token_enc: 'a', otp_code: 1, password: 'b', must_change_password: true, team: 'c' })).toEqual({ id: 1, must_change_password: true, team: 'c' });
  });
  it('makes valid, different sheet names', () => {
    const used = new Set<string>();
    const names = [1, 2, 3].map(() => sheetName('Form [A]/B: a very long name for one sheet', used));
    expect(new Set(names).size).toBe(3);
    for (const n of names) expect(n.length <= 31 && !/[\\/?*[\]:]/.test(n)).toBe(true);
  });
  it('gives each form a sheet with its questions, and keeps formulas as text', () => {
    const book = XLSX.read(buildWorkbook(XLSX, data), { type: 'array' });
    const form = book.SheetNames.find((n) => n.startsWith('Form Smash'))!;
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[form], { header: 1 });
    expect(rows).toEqual([['Sent at', 'Name', '__payment'], ['2026-12-27', '=1+1 Priya ₹', '{"id":"p"}']]);
    expect(book.Sheets[form].B2.f).toBeUndefined();
  });
  it('keeps the exact data in the zip, also when it is too long for Excel', () => {
    const zip = XLSX.CFB.read(buildBackupZip(XLSX, data, 'now') as never, { type: 'array' } as never);
    const file = (name: string) => new TextDecoder().decode(Uint8Array.from(zip.FileIndex[zip.FullPaths.findIndex((p: string) => p.endsWith(name))].content as unknown as number[]));
    expect(JSON.parse(file('data/events.json'))).toEqual(data.events);
    expect(JSON.parse(file('data/form_responses.json'))).toEqual(data.form_responses);
    expect(JSON.parse(file('data/smashoff_matches.json'))).toEqual([]);
    expect(file('READ ME.txt')).toContain('Private');
  });
});
