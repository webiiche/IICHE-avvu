import { createClient } from '@/lib/supabase/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';
import { sendMeetingInvitationEmails } from '@/lib/send-meeting-invites';
import { rejectDemoUser } from '@/lib/demo-guard';
import { isAttendanceManager } from '@/lib/attendance-helpers';
import { isPortalAdmin } from '@/lib/permissions';
import { NextResponse } from 'next/server';

// Mails go out one by one, so a big meeting needs more than the usual time.
export const maxDuration = 300;

export async function POST(request: Request) {
    try {
        const userClient = await createClient();
        const { data: { user }, error: authError } = await userClient.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // The demo account is public: it must never trigger invitation mail.
        const demoDenied = rejectDemoUser(user);
        if (demoDenied) return demoDenied;

        const body = await request.json();
        const { meetingId, customEmails, userIds } = body;
        if (!meetingId || typeof meetingId !== 'string') {
            return NextResponse.json({ error: 'Meeting ID is required' }, { status: 400 });
        }
        if (customEmails !== undefined) {
            if (
                !Array.isArray(customEmails) ||
                customEmails.length > 100 ||
                customEmails.some((e: unknown) => typeof e !== 'string' || !e.includes('@'))
            ) {
                return NextResponse.json({ error: 'Invalid customEmails' }, { status: 400 });
            }
        }

        if (userIds !== undefined) {
            if (
                !Array.isArray(userIds) ||
                userIds.length === 0 ||
                userIds.length > 500 ||
                userIds.some((id: unknown) => typeof id !== 'string' || !id)
            ) {
                return NextResponse.json({ error: 'Choose at least one person to mail' }, { status: 400 });
            }
        }

        const supabase = tryCreateAdminClient() ?? userClient;

        // Authorisation: only the meeting creator, meeting managers
        // (executive/faculty/admin, mirroring the meeting page UI), portal
        // admins, or a meeting participant (Invite-by-Email on the meeting
        // page) may trigger invitation mail for this meeting. Previously any
        // signed-in user — including the public demo account — could mail any
        // meeting's participants or arbitrary custom addresses.
        const { data: meeting } = await supabase
            .from('meetings')
            .select('id, created_by, participants')
            .eq('id', meetingId)
            .single();

        if (!meeting) {
            return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
        }

        let allowed = meeting.created_by === user.id;
        if (!allowed) {
            const { data: profileRows } = await supabase
                .from('profiles')
                .select('is_admin, is_faculty, role, executive_role')
                .eq('id', user.id);
            const profile = Array.isArray(profileRows) ? profileRows[0] : profileRows;
            allowed = !!profile && (isAttendanceManager(profile as any) || isPortalAdmin(profile as any));
        }
        if (!allowed) {
            const participantIds = Array.isArray((meeting as any).participants)
                ? (meeting as any).participants.map(String)
                : [];
            allowed = participantIds.includes(user.id);
        }
        if (!allowed) {
            const { data: participantRows } = await supabase
                .from('meeting_participants')
                .select('user_id')
                .eq('meeting_id', meetingId)
                .eq('user_id', user.id);
            allowed = Array.isArray(participantRows) && participantRows.length > 0;
        }
        if (!allowed) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const result = await sendMeetingInvitationEmails(supabase, { meetingId, customEmails, userIds });

        if (result.error) {
            return NextResponse.json(
                { error: result.error, sentCount: result.sentCount, total: result.total, failedIds: result.failedIds },
                { status: result.status || 500 },
            );
        }

        return NextResponse.json({
            success: true,
            message: result.message,
            sentCount: result.sentCount,
            total: result.total,
            failedIds: result.failedIds,
        });
    } catch (error: any) {
        console.error('Error sending meeting invites:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
