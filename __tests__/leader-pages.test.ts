import { describe, expect, it } from 'vitest';
import { fallbackIicheAiReply, splitPortalNavigate } from '@/lib/iiche-ai';
import { openPortalPage, type IicheAiToolCtx } from '@/lib/iiche-ai-actions';
import { hideLeaderPages, isLeaderOnlyPath, LEADER_ONLY_NOTE } from '@/lib/leader-pages';

const ctx = (isLeader: boolean) => ({ isLeader }) as IicheAiToolCtx;

describe('leader-only pages in the assistant', () => {
  it('matches only hiring and election', () => {
    expect(isLeaderOnlyPath('/dashboard/hiring')).toBe(true);
    expect(isLeaderOnlyPath('/dashboard/election?x=1')).toBe(true);
    expect(isLeaderOnlyPath('/dashboard/forms')).toBe(false);
    expect(isLeaderOnlyPath('/dashboard')).toBe(false);
    expect(isLeaderOnlyPath(undefined)).toBe(false);
  });

  it('opens them for leaders and refuses other members', async () => {
    for (const page of ['hiring', 'election']) {
      expect(await openPortalPage(ctx(true), { page })).toContain(`NAVIGATE:/dashboard/${page}`);
      expect(await openPortalPage(ctx(false), { page })).toBe(LEADER_ONLY_NOTE);
    }
    expect(await openPortalPage(ctx(false), { page: 'forms' })).toContain('NAVIGATE:/dashboard/forms');
  });

  it('removes the link but keeps the explanation', () => {
    const split = splitPortalNavigate(fallbackIicheAiReply('election'), 'election');
    const member = hideLeaderPages(split, false);
    expect(member.navigate).toBeUndefined();
    expect(member.reply).not.toContain('/dashboard/election');
    expect(member.reply).toContain(LEADER_ONLY_NOTE);
    expect(member.reply).toContain('AIChE executives can contest');
    expect(hideLeaderPages(split, true)).toEqual(split);
  });

  it('removes links the model writes and leaves other pages alone', () => {
    const reply = 'See [Hiring](/dashboard/hiring), Election (/dashboard/election) or https://x.in/dashboard/hiring, and /dashboard/forms.';
    const member = hideLeaderPages({ reply, navigate: '/dashboard/forms' }, false);
    expect(member.reply).toBe('See Hiring, Election or, and /dashboard/forms.');
    expect(member.navigate).toBe('/dashboard/forms');
  });
});
