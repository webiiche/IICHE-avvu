/** Where this tab is on the pH scale. The page colours follow the same scale. */
export default function PhScale({ ph }: { ph: number }) {
  return (
    <div className="lp-ph" style={{ '--at': (ph - 1) / 13 } as React.CSSProperties} aria-hidden>
      <div className="lp-ph-tube" />
      <div className="lp-ph-mark">pH {ph}</div>
    </div>
  );
}
