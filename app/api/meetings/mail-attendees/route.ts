import { createClient } from '@/lib/supabase/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { sendEmailWithRetry } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

function escapeHtml(value: string) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Mail everyone who attended (was marked present) a meeting. */
export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = (await request.json()) as { meetingId?: string; subject?: string; message?: string };
        const meetingId = String(body.meetingId || '');
        if (!meetingId) return NextResponse.json({ error: 'meetingId is required' }, { status: 400 });

        const directory = tryCreateAdminClient() ?? supabase;

        const { data: meeting } = await directory
            .from('meetings')
            .select('id, title, created_by')
            .eq('id', meetingId)
            .single();
        if (!meeting) return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });

        const { data: profile } = await directory
            .from('profiles')
            .select('is_admin, role')
            .eq('id', user.id)
            .single();
        const isAdmin =
            !!profile?.is_admin || profile?.role === 'super_admin' || profile?.role === 'secretary';
        if (!isAdmin && meeting.created_by !== user.id) {
            return NextResponse.json(
                { error: 'Only admins or the meeting creator can mail attendees' },
                { status: 403 },
            );
        }

        const { data: attendanceRows } = await directory
            .from('meeting_attendance')
            .select('user_id')
            .eq('meeting_id', meetingId)
            .eq('status', 'present');
        const userIds = [
            ...new Set((attendanceRows || []).map((r: any) => r.user_id).filter(Boolean)),
        ];
        if (userIds.length === 0) {
            return NextResponse.json({ error: 'No attendees marked present yet' }, { status: 400 });
        }

        const { data: people } = await directory
            .from('profiles')
            .select('id, name, email')
            .in('id', userIds);
        const recipients = (people || []).filter((p: any) => p.email);
        if (recipients.length === 0) {
            return NextResponse.json({ error: 'None of the attendees has an email address' }, { status: 400 });
        }

        const origin =
            request.headers.get('origin') ||
            request.headers.get('referer')?.replace(/\/[^/]*$/, '') ||
            '';
        const feedbackLink = origin ? `${origin}/dashboard/meetings/${meetingId}` : '';
        const subject = (body.subject || '').trim() || `Feedback for ${meeting.title}`;
        const message = (body.message || '').trim();

        let sent = 0;
        const failed: string[] = [];
        for (const person of recipients) {
            const html = `
<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">
  <h2 style="color:#4f46e5;margin:0 0 8px">${escapeHtml(meeting.title)}</h2>
  <p style="color:#6b7280;font-size:13px;margin:0 0 16px">Thank you for attending the meeting.</p>
  ${message ? `<p style="white-space:pre-wrap;font-size:15px">${escapeHtml(message)}</p>` : ''}
  ${feedbackLink ? `<p style="margin-top:20px"><a href="${feedbackLink}" style="background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">Give feedback</a></p>` : ''}
  <p style="color:#9ca3af;font-size:12px;margin-top:24px">IIChE AVVU Student Chapter</p>
</div>`;
            const result = await sendEmailWithRetry(person.email, subject, html, { transactional: true }, 2);
            if (result.success) sent += 1;
            else failed.push(person.name || person.email);
        }

        return NextResponse.json({
            sent,
            failed,
            total: recipients.length,
            message: `Mail sent to ${sent} of ${recipients.length} attendee(s)${failed.length ? ` - failed: ${failed.join(', ')}` : ''}`,
        });
    } catch (error: any) {
        console.error('Error mailing meeting attendees:', error);
        return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
    }
}
