import FlaskMark from '@/components/landing/FlaskMark';

/** The IIChE logo of the portal: the same drawing as on the website, in white (.portal-logo in app/globals.css). */
export default function DynamicLogo({ width = 40, height = 40, className = '' }: { width?: number; height?: number; className?: string }) {
  return (
    <span role="img" aria-label="IIChE" className={`portal-logo ${className}`} style={{ width, height }}>
      <FlaskMark />
    </span>
  );
}
