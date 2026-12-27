import { NextResponse } from 'next/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';
import { requirePortalAdmin } from '@/lib/require-admin';
import { BACKUP_TABLES, withoutSecrets } from '@/lib/portal-backup';

export const dynamic = 'force-dynamic';

const PAGE = 200;

/** One page of one table for the admin backup (components/dashboard/BackupCard.tsx). Only reads. */
export async function GET(request: Request) {
  const denied = await requirePortalAdmin();
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const table = params.get('table') || '';
  const after = params.get('after');
  if (!Object.prototype.hasOwnProperty.call(BACKUP_TABLES, table)) return NextResponse.json({ error: 'Unknown table' }, { status: 400 });
  const key = BACKUP_TABLES[table];

  const admin = tryCreateAdminClient();
  if (!admin) return NextResponse.json({ error: 'Backups are not set up on this server' }, { status: 500 });

  let query = admin.from(table).select('*', after ? undefined : { count: 'exact' }).order(key).limit(PAGE);
  if (after) query = query.gt(key, after);
  const { data, error, count } = await query;
  if (error) {
    // Not on this database: the page says so instead of stopping the whole backup.
    if (error.code === 'PGRST205' || error.code === '42P01') return NextResponse.json({ missing: true });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const rows = (data || []) as Record<string, unknown>[];
  return NextResponse.json(
    { rows: rows.map(withoutSecrets), count, next: rows.length === PAGE ? rows[rows.length - 1][key] : null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
