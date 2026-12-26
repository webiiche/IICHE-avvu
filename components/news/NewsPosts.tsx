'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { loadPortalShell } from '@/lib/portal-shell';
import { formatPortalDate } from '@/lib/portal-date';
import { NEWS_TOPICS, checkNewsPost, webLink, type NewsPost, type NewsTopic } from '@/lib/news';

const FIELD = 'w-full border rounded-lg px-3 py-2 text-sm';

function authorName(post: NewsPost): string {
  const author = Array.isArray(post.author) ? post.author[0] : post.author;
  return author?.name || 'Member';
}

/** What our own faculty and office bearers posted under this topic, and the form to add more. */
export default function NewsPosts({ topic, posts }: { topic: NewsTopic; posts: NewsPost[] }) {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [canPost, setCanPost] = useState(false);
  const [canRemoveAny, setCanRemoveAny] = useState(false);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState({ title: '', body: '', link: '', closesOn: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void loadPortalShell().then((shell) => {
      setUserId(shell?.profile?.id ?? '');
      setCanPost(shell?.can_post_notice === true);
      setCanRemoveAny(Boolean(shell?.profile?.is_admin || shell?.profile?.is_faculty));
    }).catch(() => {});
  }, []);

  const change = (part: Partial<typeof draft>) => setDraft((now) => ({ ...now, ...part }));

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    const checked = checkNewsPost(draft);
    if ('error' in checked) {
      setMessage(checked.error);
      return;
    }
    setBusy(true);
    setMessage('');
    const { error } = await createClient().from('news_posts').insert({
      ...checked,
      topic,
      author_id: userId,
      closes_on: topic === 'internships' && draft.closesOn ? draft.closesOn : null,
    });
    setBusy(false);
    if (error) {
      setMessage(`Not posted: ${error.message}`);
      return;
    }
    setDraft({ title: '', body: '', link: '', closesOn: '' });
    setWriting(false);
    router.refresh();
  }

  async function remove(post: NewsPost) {
    if (!window.confirm(`Remove "${post.title}"?`)) return;
    setMessage('');
    const { error } = await createClient().from('news_posts').delete().eq('id', post.id);
    if (error) setMessage(`Not removed: ${error.message}`);
    else router.refresh();
  }

  if (!posts.length && !canPost) return null;

  return (
    <section aria-label="Posted by our chapter" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="dashboard-section-title text-lg font-bold">From our chapter</h2>
        {canPost && !writing && (
          <button type="button" onClick={() => setWriting(true)} className="btn-gradient-blue rounded-xl px-4 py-2 text-sm font-semibold">
            Add a post
          </button>
        )}
      </div>
      {writing && (
        <form onSubmit={publish} className="premium-panel space-y-3 rounded-2xl p-4">
          <p className="text-sm font-semibold text-gray-900">New post in {NEWS_TOPICS.find((t) => t.id === topic)?.title}</p>
          <label className="block text-xs font-semibold text-gray-700">Title
            <input className={`${FIELD} mt-1`} maxLength={200} value={draft.title} onChange={(e) => change({ title: e.target.value })} />
          </label>
          <label className="block text-xs font-semibold text-gray-700">
            {topic === 'department' ? 'What was done, and by whom' : 'Details'}
            <textarea className={`${FIELD} mt-1 min-h-[7rem]`} maxLength={3000} value={draft.body} onChange={(e) => change({ body: e.target.value })} />
          </label>
          <label className="block text-xs font-semibold text-gray-700">Link (optional)
            <input className={`${FIELD} mt-1`} inputMode="url" value={draft.link} onChange={(e) => change({ link: e.target.value })} />
          </label>
          {topic === 'internships' && (
            <label className="block text-xs font-semibold text-gray-700">Last date to apply (optional). The post goes away after this day.
              <input type="date" className={`${FIELD} mt-1`} value={draft.closesOn} onChange={(e) => change({ closesOn: e.target.value })} />
            </label>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="btn-gradient-blue rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50">
              {busy ? 'Posting…' : 'Post'}
            </button>
            <button type="button" onClick={() => { setWriting(false); setMessage(''); }} className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-700">
              Cancel
            </button>
          </div>
        </form>
      )}
      {message && <p role="alert" className="premium-panel rounded-xl px-4 py-2 text-sm text-rose-700">{message}</p>}
      {posts.length > 0 && (
        <ul className="space-y-3">
          {posts.map((post) => {
            const link = webLink(post.link);
            return (
              <li key={post.id} className="premium-panel rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words font-bold text-gray-900">{post.title}</h3>
                  {(canRemoveAny || (userId && post.author_id === userId)) && (
                    <button type="button" onClick={() => remove(post)} className="shrink-0 text-sm text-rose-700" aria-label={`Remove ${post.title}`}>Remove</button>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {authorName(post)} · {formatPortalDate(post.created_at)}
                  {post.closes_on && ` · Apply by ${formatPortalDate(post.closes_on)}`}
                </p>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-800">{post.body}</p>
                {link && <a href={link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-indigo-700 underline">Open link</a>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
