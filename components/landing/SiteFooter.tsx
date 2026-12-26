import Link from 'next/link';
import FlaskMark from '@/components/landing/FlaskMark';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { SMASHOFF_SITE_URL } from '@/lib/smashoff';

export const EMAIL = 'iiche@cb.amrita.edu';

export default function SiteFooter() {
  return (
    <footer className="lp-footer">
      <span className="lp-footer-marks">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/aiche-mark.svg" alt="" className="is-white" width={62} height={58} />
        <FlaskMark />
      </span>
      <div>
        <p><strong>AIChE and IIChE AVVU SC</strong></p>
        <p>Department of Chemical Engineering and Materials Science<br />Amrita Vishwa Vidyapeetham, Coimbatore</p>
        <p><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
      </div>
      <nav aria-label="Follow us">
        <a href="https://instagram.com/iiche_avvu" target="_blank" rel="noreferrer">Instagram</a>
        <a href="https://www.linkedin.com/company/iiche-avvu/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a href="https://www.facebook.com/profile.php?id=61550312694931" target="_blank" rel="noreferrer">Facebook</a>
      </nav>
      <nav aria-label="More pages">
        <Link href="/play">Games</Link>
        <Link href="/gate">GATE practice</Link>
        <Link href="/news">News</Link>
        <a href={getKickoffSiteUrl()}>Kick Off</a>
        <a href={SMASHOFF_SITE_URL}>Smash Off</a>
        <Link href="/login">Member login</Link>
      </nav>
    </footer>
  );
}
