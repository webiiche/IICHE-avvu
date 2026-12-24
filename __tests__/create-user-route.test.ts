import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  user: null as { id: string; email?: string } | null,
  profile: null as Record<string, unknown> | null,
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.profile }) }) }) }),
  }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  tryCreateAdminClient: () => ({
    auth: { admin: { createUser: state.createUser, deleteUser: state.deleteUser } },
    from: () => ({ upsert: state.upsert }),
  }),
}));

import { POST } from '@/app/api/admin/create-user/route';

const call = (role = 'committee_head') =>
  POST(
    new Request('http://localhost/api/admin/create-user', {
      method: 'POST',
      body: JSON.stringify({ name: 'A', email: 'a@example.com', username: 'a', role }),
    }),
  );

describe('POST /api/admin/create-user', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = { id: 'caller', email: 'admin@example.com' };
    state.profile = { is_admin: true };
    state.createUser.mockResolvedValue({ data: { user: { id: 'new' } }, error: null });
    state.deleteUser.mockResolvedValue({ error: null });
    state.upsert.mockResolvedValue({ error: null });
  });

  it('rejects callers who are not signed in', async () => {
    state.user = null;
    expect((await call()).status).toBe(401);
    expect(state.createUser).not.toHaveBeenCalled();
  });

  it('rejects ordinary members and the demo account', async () => {
    state.profile = { is_admin: false, role: 'committee_head' };
    expect((await call()).status).toBe(403);
    state.profile = { is_admin: true };
    state.user = { id: 'demo', email: 'demo@iiche-avvu.local' };
    expect((await call()).status).toBe(403);
    expect(state.createUser).not.toHaveBeenCalled();
  });

  it('rejects faculty who are not admins', async () => {
    state.profile = { is_admin: false, is_faculty: true, role: 'faculty_advisor' };
    expect((await call()).status).toBe(403);
    expect(state.createUser).not.toHaveBeenCalled();
  });

  it('refuses privileged roles even for an admin', async () => {
    expect((await call('super_admin')).status).toBe(400);
    expect(state.createUser).not.toHaveBeenCalled();
  });

  it('creates a login with a random password that must be changed', async () => {
    const res = await call();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.tempPassword).toMatch(/^Tmp-/);
    expect(state.createUser.mock.calls[0][0].password).toBe(body.tempPassword);
    expect(state.upsert.mock.calls[0][0]).toMatchObject({ id: 'new', must_change_password: true });
  });

  it('removes the login when the profile cannot be saved', async () => {
    state.upsert.mockResolvedValue({ error: new Error('duplicate username') });
    expect((await call()).status).toBe(400);
    expect(state.deleteUser).toHaveBeenCalledWith('new');
  });
});
