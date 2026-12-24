import type { ReactNode } from 'react';

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  colors?: string[];
  /** Kept for existing call sites. The gradient no longer moves: repainting it on every frame slowed phones down. */
  animationSpeed?: number;
}

/** Gradient-coloured text (portal palette). */
export default function GradientText({
  children,
  className = '',
  colors = ['#0d9488', '#2563eb', '#06b6d4', '#0d9488'],
}: GradientTextProps) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <span
        className="relative z-[2] text-transparent bg-clip-text [-webkit-text-fill-color:transparent]"
        style={{ backgroundImage: `linear-gradient(to right, ${colors.join(', ')})` }}
      >
        {children}
      </span>
    </div>
  );
}
