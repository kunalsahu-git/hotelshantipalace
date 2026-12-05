/** @type {import('next').NextConfig} */
const ONE_WEEK = 60 * 60 * 24 * 7;

const nextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Remote photos never change under the same URL, so keep optimized copies for 30 days.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

nextConfig.headers = async () => [
  { source: '/:path*', headers: SECURITY_HEADERS },
  {
    // Un-hashed files in /public: cache for a week and revalidate in the background.
    source: '/:file(logo.svg|logo-2x.svg|pehnava-logo.svg|favicon.ico)',
    headers: [{ key: 'Cache-Control', value: `public, max-age=${ONE_WEEK}, stale-while-revalidate=86400` }],
  },
  {
    source: '/:dir(pehnava|favicon)/:path*',
    headers: [{ key: 'Cache-Control', value: `public, max-age=${ONE_WEEK}, stale-while-revalidate=86400` }],
  },
];

module.exports = nextConfig;
