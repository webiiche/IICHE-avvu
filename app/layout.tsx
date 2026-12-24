import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import './christmas-theme.css';
import ChristmasTheme from '@/components/ChristmasTheme';
import { Toaster } from 'react-hot-toast';
import { buildMetadataIcons } from '@/lib/pwa-icons';

const inter = Inter({ subsets: ['latin'] });

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'AIChE and IIChE AVVU SC',
    description: 'Official portal for AIChE and IIChE AVVU SC, Amrita Vishwa Vidyapeetham, Coimbatore',
    applicationName: 'AIChE and IIChE AVVU SC',
    manifest: '/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      title: 'AIChE and IIChE AVVU SC',
      statusBarStyle: 'black-translucent',
    },
    formatDetection: {
      telephone: false,
    },
    icons: buildMetadataIcons(),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#7DD3C0' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Open the database connection while the page code is still downloading. */}
        {process.env.NEXT_PUBLIC_SUPABASE_URL ? (
          <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} crossOrigin="anonymous" />
        ) : null}
      </head>
      <body className={`${inter.className} portal-app-body`}>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
                  var active = ist.getFullYear() === 2026 && ist.getMonth() === 11 && ist.getDate() >= 1 && ist.getDate() <= 25;
                  if (active) {
                    if (localStorage.getItem('portal-theme-christmas-backup') === null) {
                      localStorage.setItem('portal-theme-christmas-backup', localStorage.getItem('portal-theme') || '');
                    }
                    localStorage.setItem('portal-theme', 'dark-gradient');
                    document.documentElement.setAttribute('data-christmas', 'true');
                    document.documentElement.setAttribute('data-portal-theme', 'dark');
                  } else {
                    var backup = localStorage.getItem('portal-theme-christmas-backup');
                    if (backup !== null) {
                      if (backup) localStorage.setItem('portal-theme', backup);
                      else localStorage.removeItem('portal-theme');
                      localStorage.removeItem('portal-theme-christmas-backup');
                    }
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var saved = localStorage.getItem('portal-theme');
                  var theme = saved === 'light-gradient' ? 'light' : 'dark';
                  document.documentElement.setAttribute('data-portal-theme', theme);
                } catch (e) {
                  document.documentElement.setAttribute('data-portal-theme', 'dark');
                }
              })();
            `,
          }}
        />
        {children}
        <Toaster position="top-right" />
        <ChristmasTheme />
      </body>
    </html>
  );
}
