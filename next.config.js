const SMASHOFF_SITE = [{ type: 'host', value: 'smashoff\\.iicheavvu\\.in' }];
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
  // smashoff.iicheavvu.in shows the Smash Off pages at short addresses. Everything else opens on the portal.
  async redirects() {
    return [
      { source: '/smashoff', has: SMASHOFF_SITE, destination: '/', permanent: false },
      { source: '/smashoff/:path+', has: SMASHOFF_SITE, destination: '/:path+', permanent: false },
      {
        source: `/:path((?!_next/|api/|(?:${SMASHOFF_PAGES})$|.*\\.).+)`,
        has: SMASHOFF_SITE,
        destination: 'https://www.iicheavvu.in/:path',
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/', has: SMASHOFF_SITE, destination: '/smashoff' },
        { source: `/:page(${SMASHOFF_PAGES})`, has: SMASHOFF_SITE, destination: '/smashoff/:page' },
      ],
    };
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
