import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.hoisted(() => vi.fn(async (_ids: string[], _payload: any) => ({ sent: 1, failed: 0 })));
vi.mock('@/lib/push/send-web-push', () => ({ sendWebPushToUsers: push }));
import { dueReminder, reminderText, sendDueEventReminders } from '@/lib/event-reminders';

const at = (text: string) => Date.parse(`${text}+05:30`);
const event = { id: 'e1', title: 'Quantum', event_date: '2027-01-06T03:30:00+00:00', location: 'Hall' }; // 9 am in India

describe('when a reminder is due', () => {
  it('the day before from 9 am, and in the last hour', () => {
    const due = (text: string) => dueReminder(event, at(text));
    expect(['2027-01-04T20:00', '2027-01-05T00:30', '2027-01-05T08:59', '2027-01-05T09:00', '2027-01-05T23:59'].map(due)).toEqual([null, null, null, 'day', 'day']);
    expect(['2027-01-06T07:59', '2027-01-06T08:00', '2027-01-06T08:59', '2027-01-06T09:00', '2027-01-06T12:00'].map(due)).toEqual([null, 'hour', 'hour', null, null]);
  });
  it('says when and where', () => {
    expect(reminderText(event, 'day')).toEqual({ title: 'Tomorrow: Quantum', message: expect.stringMatching(/^You are registered\. It starts tomorrow at 09:00 am, at Hall\.$/i) });
    expect(reminderText({ ...event, location: null }, 'hour').message).toMatch(/^Starts at 09:00 am\. See you there!$/i);
  });
});

function fakeDb() {
  const rows: Record<string, any[]> = {
    events: [event],
    notifications: [],
    event_participants: [{ user_id: 'u1', participant_email: null }, { user_id: null, participant_email: ' B@X.in' }, { user_id: null, participant_email: 'guest@y.in' }, { user_id: 'u1', participant_email: 'a@x.in' }],
    profiles: [{ id: 'u1', email: 'a@x.in' }, { id: 'u2', email: 'b@x.in' }, { id: 'u3', email: 'c@x.in' }],
  };
  return {
    rows,
    from: (table: string) => {
      const same: [string, any][] = [];
      let result: any = null;
      const q: any = new Proxy({}, {
        get: (_t, name) => {
          if (name === 'then') return (done: any) => done({ data: result ?? rows[table].filter((r) => same.every(([k, v]) => r[k] === undefined || r[k] === v)), error: null });
          return (...args: any[]) => {
            if (name === 'eq') same.push([args[0], args[1]]);
            if (name === 'upsert') {
              result = args[0].filter((r: any) => !rows[table].some((x) => x.id === r.id));
              rows[table].push(...result);
            }
            return q;
          };
        },
      });
      return q;
    },
  } as any;
}

describe('sending', () => {
  beforeEach(() => push.mockClear());
  it('goes once to each registered member, found by account or email', async () => {
    const db = fakeDb();
    expect(await sendDueEventReminders(db, at('2027-01-05T10:00'))).toBe(2);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toEqual(['u1', 'u2']);
    expect(await sendDueEventReminders(db, at('2027-01-05T10:05'))).toBe(0);
    db.rows.notifications.shift(); // one member deletes theirs
    expect(await sendDueEventReminders(db, at('2027-01-05T10:10'))).toBe(0);
    expect(await sendDueEventReminders(db, at('2027-01-06T08:10'))).toBe(2);
    expect(push).toHaveBeenCalledTimes(2);
  });
  it('two at the same moment still send one each', async () => {
    const db = fakeDb();
    const both = await Promise.all([sendDueEventReminders(db, at('2027-01-05T10:00')), sendDueEventReminders(db, at('2027-01-05T10:00'))]);
    expect(both.sort()).toEqual([0, 2]);
  });
  it('a changed date gets its own reminder', async () => {
    const db = fakeDb();
    await sendDueEventReminders(db, at('2027-01-05T10:00'));
    db.rows.events = [{ ...event, event_date: '2027-01-08T03:30:00+00:00' }];
    expect(await sendDueEventReminders(db, at('2027-01-07T10:00'))).toBe(2);
  });
  it('a local copy never sends', async () => {
    const { GET } = await import('@/app/api/events/reminders/route');
    expect(await (await GET()).json()).toEqual({ ok: true, off: true });
  });
});
