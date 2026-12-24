/** Text that appears word by word (CSS only). */

interface GsapTextProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';
  delay?: number;
  stagger?: number;
  duration?: number;
  split?: 'chars' | 'words';
}

export default function GsapText({
  text,
  className = '',
  as: Tag = 'h2',
  delay = 0,
  stagger = 0.03,
  duration = 0.55,
  split = 'words',
}: GsapTextProps) {
  const parts =
    split === 'chars'
      ? Array.from(text)
      : text.split(/(\s+)/).filter((p) => p.length > 0);

  return (
    <Tag className={className} aria-label={text}>
      {parts.map((part, i) =>
        part.trim() === '' ? (
          <span key={`s-${i}`}>{part}</span>
        ) : (
          <span
            key={`${part}-${i}`}
            className="portal-text-in inline-block"
            style={{
              whiteSpace: split === 'chars' && part === ' ' ? 'pre' : undefined,
              animationDuration: `${duration}s`,
              animationDelay: `${delay + i * stagger}s`,
            }}
          >
            {part === ' ' ? '\u00A0' : part}
            {split === 'words' && !/\s/.test(part) ? '\u00A0' : null}
          </span>
        ),
      )}
    </Tag>
  );
}
