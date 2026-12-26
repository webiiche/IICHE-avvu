'use client';

import AicheLogo from '@/components/AicheLogo';
import DynamicLogo from '@/components/DynamicLogo';
import { usePortalName } from '@/components/PortalName';

interface BrandingBadgeProps {
  className?: string;
}

export default function BrandingBadge({ className = '' }: BrandingBadgeProps) {
  const portalName = usePortalName();
  return (
    <div className={`premium-panel rounded-2xl p-3 sm:p-4 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="logo-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"><AicheLogo size={32} /></span>
        <span className="logo-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"><DynamicLogo width={32} height={32} /></span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-gray-900 leading-tight">{portalName}</p>
          <p className="text-xs text-indigo-600/90 font-medium truncate">Fueled by Passion, Driven by Students</p>
        </div>
      </div>
    </div>
  );
}

