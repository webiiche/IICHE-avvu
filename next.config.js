const SMASHOFF_SITE = [{ type: 'host', value: 'smashoff\\.iicheavvu\\.in' }];
const SMASHOFF_NEW = '/events/smash-off';
const KICKOFF_NEW = '/events/kick-off';
const SMASHOFF_PAGES = 'players|schedule|standings|register|me';

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['unpdf'],
    optimizePackageImports: ['lucide-react', 'framer-motion', 'date-fns', 'html5-qrcode'],
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  compiler: {
    removeConsole:
      process.env.NODE_ENV === 'production'
        ? { exclude: ['error', 'warn'] }
        : false,
  },
  // Both tournaments are over. Their old links, form links and QR codes open the results. Everything else on smashoff.iicheavvu.in opens on the portal.
  async redirects() {
    return [
      { source: '/', has: SMASHOFF_SITE, destination: SMASHOFF_NEW, permanent: false },
      { source: '/forms/cda4fbcc-6b64-42d6-b99b-fcb03b1c04a9', destination: SMASHOFF_NEW, permanent: false },
      { source: '/forms/1799d46b-804a-4e0b-b602-551755f0e8b7', destination: KICKOFF_NEW, permanent: false },
      // The wings and office bearers had pages of their own; now they are on the Team tab of the website.
      { source: '/people', destination: '/team', permanent: false },
      { source: '/executive', destination: '/team', permanent: false },
      { source: '/committees', destination: '/team#wings', permanent: false },
      { source: '/committees/:id', destination: '/team#wing-:id', permanent: false },
      { source: '/kickoff/:path*', destination: KICKOFF_NEW, permanent: false },
      { source: '/smashoff/:path*', destination: SMASHOFF_NEW, permanent: false },
      { source: `/:page(${SMASHOFF_PAGES})`, has: SMASHOFF_SITE, destination: SMASHOFF_NEW, permanent: false },
      {
        source: `/:path((?!_next/|api/|smashoff(?:/|$)|(?:${SMASHOFF_PAGES})$|.*\\.).+)`,
        has: SMASHOFF_SITE,
        destination: 'https://www.iicheavvu.in/:path',
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self)' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
