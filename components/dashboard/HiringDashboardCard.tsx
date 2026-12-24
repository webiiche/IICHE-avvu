'use client';

import { useEffect, useState } from 'react';
import { isPortalLeader } from '@/lib/permissions';
import { loadPortalShell } from '@/lib/portal-shell';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';

/** Hiring access is checked after paint so login stampedes don’t wait on can_access_hiring. */
export default function HiringDashboardCard({ index = 0 }: { index?: number }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadPortalShell().then((shell) => {
      if (!cancelled && shell?.can_access_hiring && isPortalLeader(shell.profile)) setShow(true);
    });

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
