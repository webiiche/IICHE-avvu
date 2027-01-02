'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import { isEventLogisticsCommittee } from '@/lib/event-logistics';
import { isPortalAdmin } from '@/lib/permissions';
import { recallPage, rememberPage } from '@/lib/page-memory';

type Access = { isAdmin?: boolean; canManage: boolean; isReferee: boolean; isUmpire: boolean };

/** Kickoff and Smash Off controls. Only shows links; the pages and the database check access themselves. */
export default function EventControlCards() {
  const [access, setAccess] = useState<Access>({ canManage: false, isReferee: false, isUmpire: false });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const remembered = recallPage<Access>('event-controls', user.id);
      if (remembered) setAccess(remembered);

      const [{ data: profile, error }, { data: memberships }, { data: referee }, { data: umpire }] = await Promise.all([
        supabase.from('profiles').select('role, is_admin, is_faculty').eq('id', user.id).maybeSingle(),
        supabase.from('committee_members').select('position, committees(name)').eq('user_id', user.id),
        supabase.from('kickoff_referees').select('user_id').eq('user_id', user.id).maybeSingle(),
        supabase.from('smashoff_umpires').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      if (error || cancelled) return;
      const canManage =
        isPortalAdmin(profile) ||
        profile?.is_faculty === true ||
        ((memberships || []) as any[]).some((m) => {
          const committee = Array.isArray(m.committees) ? m.committees[0] : m.committees;
          return isEventLogisticsCommittee(committee?.name) && ['head', 'co_head'].includes(String(m.position));
        });
      const next = { isAdmin: isPortalAdmin(profile), canManage, isReferee: !!referee, isUmpire: !!umpire };
      rememberPage('event-controls', user.id, next);
      setAccess(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { isAdmin, canManage, isReferee, isUmpire } = access;
  return (
    <>
      {isAdmin && (
        <AnimatedDashboardCard
          href="/dashboard/admin/events"
          iconName="Pencil"
          title="Edit events"
          description="Change the description, date, venue, fee, budget and everything else"
          gradient
          gradientFrom="indigo-600"
          gradientTo="violet-600"
          index={0}
        />
      )}
      {(canManage || isReferee) && (
        <AnimatedDashboardCard
          href="/dashboard/kickoff"
          iconName="Trophy"
          title={canManage ? 'Kickoff Control' : 'Kickoff Referee'}
          description={canManage ? 'Manage tournament and live scores' : 'Confirm squads and run live match timer'}
          gradient
          gradientFrom="green-600"
          gradientTo="green-700"
          index={0}
        />
      )}
      {(canManage || isUmpire) && (
        <AnimatedDashboardCard
          href="/dashboard/smashoff"
          iconName="Trophy"
          title={canManage ? 'Smash Off Control' : 'Smash Off Umpire'}
          description={canManage ? 'Manage tournament and live scores' : 'Run the toss and score matches point by point'}
          gradient
          gradientFrom="blue-600"
          gradientTo="blue-700"
          index={1}
        />
      )}
    </>
  );
}
