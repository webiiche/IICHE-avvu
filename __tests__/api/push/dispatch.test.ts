import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSendWebPushToUsers = vi.fn().mockResolvedValue({ sent: 1, failed: 0 });

vi.mock('@/lib/push/send-web-push', () => ({
  sendWebPushToUsers: (...args: any[]) => mockSendWebPushToUsers(...args),
}));

const mockSupabase = {
  auth: { getUser: vi.fn() },
};

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => Promise.resolve(mockSupabase)),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({ get: vi.fn(), set: vi.fn() })),
}));

import { POST } from '@/app/api/push/dispatch/route';

function makeRequest(body: Record<string, any>): Request {
  return new Request('http://localhost:3000/api/push/dispatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/api/push/dispatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendWebPushToUsers.mockResolvedValue({ sent: 1, failed: 0 });
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'member@test.com' } },
      error: null,
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const res = await POST(makeRequest({ items: [{ userId: 'u2', title: 'Hi', body: 'Hello' }] }));
    expect(res.status).toBe(401);
    expect(mockSendWebPushToUsers).not.toHaveBeenCalled();
  });

  it('returns 403 for the public demo account and sends nothing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'demo-id', email: 'demo@iiche-avvu.local' } },
      error: null,
    });
    const res = await POST(makeRequest({ items: [{ userId: 'u2', title: 'Hi', body: 'Hello' }] }));
    expect(res.status).toBe(403);
    expect(mockSendWebPushToUsers).not.toHaveBeenCalled();
  });

  it('dispatches a normal signed-in member notification with an internal link', async () => {
    const res = await POST(
      makeRequest({
        items: [{ userId: 'u2', title: 'Meeting', body: 'Starts soon', url: '/dashboard/meetings/1', tag: 'meeting' }],
      }),
    );
    expect(res.status).toBe(200);
    expect(mockSendWebPushToUsers).toHaveBeenCalledWith(['u2'], {
      title: 'Meeting',
      body: 'Starts soon',
      url: '/dashboard/meetings/1',
      tag: 'meeting',
    });
  });

  it('strips external URLs instead of pushing a phishing link', async () => {
    const res = await POST(
      makeRequest({
        items: [{ userId: 'u2', title: 'Hi', body: 'Click me', url: 'https://evil.example/phish' }],
      }),
    );
    expect(res.status).toBe(200);
    const payload = mockSendWebPushToUsers.mock.calls[0][1];
    expect(payload.url).toBeUndefined();
  });

  it('returns 400 when no valid items remain', async () => {
    const res = await POST(makeRequest({ items: [{ userId: '', title: '', body: '' }] }));
    expect(res.status).toBe(400);
    expect(mockSendWebPushToUsers).not.toHaveBeenCalled();
  });
});
