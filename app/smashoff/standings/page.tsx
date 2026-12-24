'use client';

import { useSmashoff } from '@/components/smashoff/SmashoffData';
import SmashoffTable from '@/components/smashoff/SmashoffTable';

export default function SmashoffStandingsPage() {
  const { bundle } = useSmashoff();
  if (!bundle) return null;
  const hasGroup = bundle.matches.some((m) => m.stage === 'group');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl">Points table</h1>
        <p className="mt-1 text-sm">
          Win = {bundle.settings.points_win} · Loss = {bundle.settings.points_loss}. Ties are split by games won minus lost, then by rally points.
          {hasGroup ? ' Knockout matches are not counted.' : ''}
        </p>
      </div>
      <SmashoffTable />
    </div>
  );
}
