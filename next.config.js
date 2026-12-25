const SMASHOFF_SITE = [{ type: 'host', value: 'smashoff\\.iicheavvu\\.in' }];
const SMASHOFF_NEW = 'https://kickoff.iicheavvu.in/smashoff';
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
  // Smash Off moved to the Kick Off site. Everything else on smashoff.iicheavvu.in opens on the portal.
  async redirects() {
    return [
      { source: '/', has: SMASHOFF_SITE, destination: SMASHOFF_NEW, permanent: false },
      { source: '/smashoff/:path*', has: SMASHOFF_SITE, destination: `${SMASHOFF_NEW}/:path*`, permanent: false },
      { source: `/:page(${SMASHOFF_PAGES})`, has: SMASHOFF_SITE, destination: `${SMASHOFF_NEW}/:page`, permanent: false },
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
