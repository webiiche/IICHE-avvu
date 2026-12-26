import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Connection messages between two people in a meeting. Each person listens on an address of their own, so a message
 * reaches only the one it is for. Sent to the whole room, 36 people would get about half a million copies while they
 * join, and Supabase drops messages (or the connection) far below that: people are then in the room without sound.
 */
export function inboxTopic(roomId: string, peerId: string) {
    return `room:${roomId}:to:${peerId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

export type Signal = { topic: string; event: string; payload: Record<string, unknown>; private: false };

const BATCH_MS = 60;
/** Supabase limits the size of one request; offers are about 5 KB each. */
const BATCH_MAX = 20;

/** Collects messages for a moment and sends them in one request, without opening a channel to every person. */
export function createSignalSender(supabase: SupabaseClient, onFailed: (signals: Signal[]) => void) {
    let waiting: Signal[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function post(messages: Signal[]) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        try {
            const { data } = await supabase.auth.getSession();
            const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    apikey: key ?? '',
                    Authorization: `Bearer ${data.session?.access_token ?? key}`,
                },
                body: JSON.stringify({ messages }),
                keepalive: messages.length < 5,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
        } catch (err) {
            console.warn('Meeting signals not sent:', err);
            onFailed(messages);
        }
    }

    function flush() {
        timer = null;
        const all = waiting;
        waiting = [];
        for (let i = 0; i < all.length; i += BATCH_MAX) void post(all.slice(i, i + BATCH_MAX));
    }

    return {
        send(topic: string, event: string, payload: Record<string, unknown>) {
            waiting.push({ topic, event, payload, private: false });
            timer ??= setTimeout(flush, BATCH_MS);
        },
        stop() {
            if (timer) clearTimeout(timer);
            timer = null;
            waiting = [];
        },
    };
}

/** Network addresses found before the time is up travel inside the offer or the answer, instead of one message each. */
export function waitForAddresses(pc: RTCPeerConnection, ms = 1000): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
        const done = () => {
            clearTimeout(timer);
            pc.removeEventListener('icegatheringstatechange', check);
            resolve();
        };
        const check = () => { if (pc.iceGatheringState === 'complete' || pc.signalingState === 'closed') done(); };
        const timer = setTimeout(done, ms);
        pc.addEventListener('icegatheringstatechange', check);
    });
}
