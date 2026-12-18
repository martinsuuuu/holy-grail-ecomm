/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

// Photos and videos live in an R2 bucket on a shared r2.dev address that some internet providers
// block. /media/* proxies to it from our own domain so visitors never touch r2.dev directly.
const R2_ORIGIN = process.env.R2_ORIGIN || 'https://pub-d3c9717871664fb49ae2e40d4b689d88.r2.dev';

nextConfig.rewrites = async () => [{ source: '/media/:path*', destination: `${R2_ORIGIN}/:path*` }];

module.exports = nextConfig;
