import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSignalSender, inboxTopic, waitForAddresses } from '@/lib/meeting-signals';

const supabase = { auth: { getSession: async () => ({ data: { session: null } }) } } as unknown as SupabaseClient;

describe('meeting signals', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('gives each person an address of their own that is safe to use as a topic', () => {
    expect(inboxTopic('room1', 'user-1#abc')).toBe('room:room1:to:user-1_abc');
    expect(inboxTopic('room1', 'a#1')).not.toBe(inboxTopic('room1', 'a#2'));
  });

  it('sends 35 offers in two requests, each to one person', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    const sender = createSignalSender(supabase, () => undefined);
    for (let i = 0; i < 35; i += 1) sender.send(inboxTopic('r', `p${i}`), 'sdp-offer', { targetId: `p${i}` });
    await vi.advanceTimersByTimeAsync(100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const topics = fetchMock.mock.calls.flatMap(([, init]) => JSON.parse(String(init.body)).messages.map((m: { topic: string }) => m.topic));
    expect(new Set(topics).size).toBe(35);
  });

  it('hands messages back when they could not be sent, so they can take the other way', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 429 })));
    const failed = vi.fn();
    const sender = createSignalSender(supabase, failed);
    sender.send('t', 'sdp-answer', { targetId: 'a' });
    await vi.advanceTimersByTimeAsync(100);
    expect(failed).toHaveBeenCalledWith([expect.objectContaining({ event: 'sdp-answer', payload: { targetId: 'a' } })]);
  });

  it('does not wait forever for network addresses', async () => {
    const pc = Object.assign(new EventTarget(), { iceGatheringState: 'gathering', signalingState: 'stable' }) as unknown as RTCPeerConnection;
    const done = vi.fn();
    void waitForAddresses(pc, 1000).then(done);
    await vi.advanceTimersByTimeAsync(900);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toHaveBeenCalled();
  });
});
