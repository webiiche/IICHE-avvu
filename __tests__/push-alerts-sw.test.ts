import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

/** Sends two alerts of the same kind to a service worker and gives the tags they were shown with. */
async function tagsOf(file: string, renotify: boolean) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const showNotification = vi.fn(async (_title: string, _options: { tag: string }) => {});
  class Notification {}
  if (renotify) Object.defineProperty(Notification.prototype, 'renotify', { value: false });
  let now = 1000;
  const self = {
    Notification, navigator: {}, location: { origin: 'https://www.iicheavvu.in' }, registration: { showNotification },
    addEventListener: (name: string, run: (event: unknown) => void) => (handlers[name] = run),
  };
  runInNewContext(readFileSync(file, 'utf8'), { self, Notification, URL, Date: { now: () => now++ } });
  for (const body of ['one', 'two']) {
    const waits: Promise<unknown>[] = [];
    handlers.push({ data: { json: () => ({ title: 'Task', body, tag: 'task' }) }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  }
  return showNotification.mock.calls.map(([, options]) => options.tag);
}

describe.each(['public/sw.js', 'public/sw-chat.js'])('alerts of the same kind (%s)', (file) => {
  it('share a tag where the phone can alert again', async () => {
    expect(await tagsOf(file, true)).toEqual(['task', 'task']);
  });
  it('are each shown on iPhone, which would replace the first one silently', async () => {
    expect(new Set(await tagsOf(file, false)).size).toBe(2);
  });
});
