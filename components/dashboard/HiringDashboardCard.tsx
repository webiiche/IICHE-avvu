'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';

/** Hiring access is checked after paint so login stampedes don’t wait on can_access_hiring. */
export default function HiringDashboardCard({ index = 0 }: { index?: number }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) return;
        const { data } = await supabase.rpc('can_access_hiring', { p_uid: uid });
        if (!cancelled && data === true) setShow(true);
      } catch {
        /* hide hiring card if the check fails */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <AnimatedDashboardCard
      href="/dashboard/hiring"
      iconName="Users"
      title="Hiring"
      description="2nd years and AIChE executives"
      gradient
      gradientFrom="amber-500"
      gradientTo="orange-600"
      index={index}
    />
  );
}
