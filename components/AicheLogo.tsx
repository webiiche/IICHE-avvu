/** The AIChE peacock, shown next to the chapter logo. White on the dark theme (app/globals.css). */
export default function AicheLogo({ size = 38, className = '' }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/aiche-mark.svg" alt="AIChE" width={size} height={size} className={`aiche-logo object-contain ${className}`} decoding="async" />;
}
