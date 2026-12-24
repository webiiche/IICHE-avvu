import { NextResponse } from 'next/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';
import { requirePortalAdmin } from '@/lib/require-admin';
import { generateTempPassword } from '@/lib/member-password';

/** Portal roles this form may assign. Admin and faculty access is granted separately. */
const ASSIGNABLE_ROLES = new Set(['student', 'committee_member', 'committee_cohead', 'committee_head']);
const ASSIGNABLE_POSITIONS = new Set(['head', 'co_head', 'member']);

export async function POST(request: Request) {
  try {
    // Accounts made here are already approved, and only admins approve new users.
    const denied = await requirePortalAdmin();
    if (denied) return denied;

    const body = await request.json().catch(() => ({}));
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const username = String(body?.username || '').trim();
    const role = String(body?.role || '');
    const committeeId = body?.committee_id ? String(body.committee_id) : null;
    const position = String(body?.position || 'member');
    const society =
      body?.society === 'aiche' || body?.society === 'iiche'
        ? body.society
        : role === 'committee_head'
          ? 'aiche'
          : 'iiche';

    if (!name || !email || !username) {
      return NextResponse.json({ error: 'Name, email and username are required' }, { status: 400 });
    }
    if (!ASSIGNABLE_ROLES.has(role)) {
      return NextResponse.json({ error: 'This role cannot be assigned here' }, { status: 400 });
    }
    if (committeeId && !ASSIGNABLE_POSITIONS.has(position)) {
      return NextResponse.json({ error: 'Invalid committee position' }, { status: 400 });
    }

    const admin = tryCreateAdminClient();
    if (!admin) {
      return NextResponse.json({ error: 'Server is missing Supabase admin configuration' }, { status: 500 });
    }

    const tempPassword = generateTempPassword();
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name, username },
    });
    if (authError) throw authError;
    const userId = authData.user.id;

    try {
      // A database trigger may already have added the profile row, so this must be an upsert.
      const { error: profileError } = await admin.from('profiles').upsert(
        { id: userId, name, email, username, role, society, approved: true, must_change_password: true },
        { onConflict: 'id' },
      );
      if (profileError) throw profileError;

      if (committeeId) {
        const { error: memberError } = await admin
          .from('committee_members')
          .insert({ user_id: userId, committee_id: committeeId, position });
        if (memberError) throw memberError;
      }
    } catch (error) {
      // Do not leave a half-created login that blocks trying again with the same email.
      const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
      if (cleanupError) console.error('[create-user] cleanup', cleanupError.message);
      throw error;
    }

    return NextResponse.json({ success: true, tempPassword });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Could not create the user' }, { status: 400 });
  }
}
