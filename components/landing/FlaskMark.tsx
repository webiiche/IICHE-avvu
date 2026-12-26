/** The shapes of the chapter's logo, traced from public/logo.png so that it is sharp at every size. */
export const FLASK = {
  box: '90 66 1180 1354',
  glass: 'M418 78H567V348A495 495 0 1 0 793 348V78H943Q943 158 880 158V287A578 578 0 1 1 482 287V158Q418 158 418 78Z',
  tealLeaf: 'M556 415C535 480 560 540 610 620Q655 690 668 733Q600 760 542 808C525 770 505 720 478 672C492 730 505 780 510 830C400 920 385 1010 398 1150C300 1070 248 950 248 820C248 640 370 470 556 415Z',
  limeLeaf: 'M1076 655C1105 715 1112 770 1112 830C1112 1070 920 1262 680 1262Q620 1262 560 1242C640 1090 760 970 965 872C740 930 560 1030 490 1184C455 1110 455 1010 520 920C580 850 690 790 810 765C930 745 1030 730 1076 655Z',
};

/** plain: one colour, taken from the text around it. */
export default function FlaskMark({ plain, className }: { plain?: boolean; className?: string }) {
  return (
    <svg viewBox={FLASK.box} className={className} fill="currentColor" aria-hidden>
      {!plain && (
        <linearGradient id="flask-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.1" stopColor="#a6d13c" />
          <stop offset="0.85" stopColor="#3fa5b0" />
        </linearGradient>
      )}
      <path d={FLASK.glass} fill={plain ? undefined : 'url(#flask-glass)'} />
      <path d={FLASK.tealLeaf} fill={plain ? undefined : '#3fa5b0'} />
      <path d={FLASK.limeLeaf} fill={plain ? undefined : '#a6d13c'} />
    </svg>
  );
}
