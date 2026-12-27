'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { BACKUP_TABLES, buildBackupZip, type BackupData, type BackupRow } from '@/lib/portal-backup';

type Page = { rows?: BackupRow[]; count?: number | null; next?: string | number | null; missing?: boolean; error?: string };

async function readPage(table: string, after: string | number | null): Promise<Page> {
  const url = `/api/admin/backup?table=${table}${after === null ? '' : `&after=${encodeURIComponent(String(after))}`}`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const page = (await res.json()) as Page;
      if (res.ok) return page;
      if (attempt === 3 || res.status < 500) throw new Error(page.error || 'The server refused');
    } catch (e) {
      if (attempt === 3 || (e instanceof Error && e.message === 'Forbidden')) throw e;
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

/** Null when the table is not on this database. */
async function readTable(table: string): Promise<BackupRow[] | null> {
  const rows: BackupRow[] = [];
  let after: string | number | null = null;
  let expected = 0;
  do {
    const page: Page = await readPage(table, after);
    if (page.missing) return null;
    if (after === null) expected = page.count || 0;
    rows.push(...(page.rows || []));
    after = page.next ?? null;
  } while (after !== null);
  if (rows.length < expected) throw new Error(`only ${rows.length} of ${expected} rows arrived`);
  return rows;
}

export default function BackupCard() {
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const download = async () => {
    setResult(null);
    const names = Object.keys(BACKUP_TABLES);
    const found: Record<string, BackupRow[] | null> = {};
    let done = 0;
    let current = '';
    setProgress(`Reading 0 of ${names.length}…`);
    try {
      const queue = [...names];
      // A few at a time, so the database is not loaded during an event.
      await Promise.all([1, 2, 3].map(async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          try {
            found[name] = await readTable(name);
          } catch (e) {
            queue.length = 0;
            current = current || name;
            throw e;
          }
          done += 1;
          setProgress(`Reading ${done} of ${names.length}…`);
        }
      }));
      setProgress('Making the file…');
      const data: BackupData = {};
      for (const name of names) if (found[name]) data[name] = found[name] as BackupRow[];
      const missing = names.filter((name) => !found[name]);
      const now = new Date();
      const zip = buildBackupZip(await import('xlsx'), data, now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `portal-backup-${now.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16).replace(' ', '-').replace(':', '')}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      const total = Object.values(data).reduce((sum, rows) => sum + rows.length, 0);
      setResult({
        ok: missing.length === 0,
        text: `Backup downloaded: ${total.toLocaleString('en-IN')} rows from ${Object.keys(data).length} tables.${missing.length ? ` Not found on the database: ${missing.join(', ')}.` : ''}`,
      });
    } catch (e) {
      setResult({ ok: false, text: `No backup was saved${current ? `: ${current} could not be read` : ''} (${e instanceof Error ? e.message : 'no connection'}). Please try again.` });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="premium-panel rounded-2xl p-6 md:col-span-2">
      <h2 className="text-xl font-bold text-gradient mb-2">Download backup</h2>
      <p className="text-sm text-gray-600 mb-4">
        Saves members, form responses, payments, Kickoff, Smash Off, events and more in one zip with an Excel file. Photos and uploaded files are not included.
        Keep it private: it has phone numbers and emails.
      </p>
      <button type="button" onClick={() => void download()} disabled={progress !== null} className="btn-gradient-blue px-5 py-2.5 rounded-xl font-semibold inline-flex items-center gap-2 disabled:opacity-60">
        <Download className="w-4 h-4" /> {progress || 'Download backup'}
      </button>
      {result && <p role="status" className={`mt-3 text-sm font-semibold ${result.ok ? 'text-green-700' : 'text-red-600'}`}>{result.text}</p>}
    </div>
  );
}
