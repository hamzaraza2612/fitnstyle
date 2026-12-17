import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // "standalone" makes a small self-contained server for the Docker image.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  transpilePackages: ['@fitnstyle/core'],
  poweredByHeader: false,
  images: { unoptimized: true },
  // Private pages stay out of search results.
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    return ['/app/:path*', '/app', '/admin', '/setup', '/t/:path*'].map((source) => ({ source, headers: noindex }));
  },
};

export default nextConfig;
