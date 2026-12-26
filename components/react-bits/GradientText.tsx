import type { ReactNode } from 'react';

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  /** Without these it has the colours of the portal (app/portal-look.css), which move once when the page opens. */
  colors?: string[];
  /** Kept for existing call sites. The gradient does not keep moving: repainting it on every frame slowed phones down. */
  animationSpeed?: number;
}

/** Gradient-coloured text (portal palette). */
export default function GradientText({
  children,
  className = '',
  colors,
}: GradientTextProps) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <span
        className="relative z-[2] portal-gradient-text text-transparent bg-clip-text [-webkit-text-fill-color:transparent]"
        style={colors && { backgroundImage: `linear-gradient(to right, ${colors.join(', ')})` }}
      >
        {children}
      </span>
    </div>
  );
}
