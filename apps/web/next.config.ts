import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // "standalone" makes a small self-contained server for the Docker image.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  transpilePackages: ['@fitnstyle/core'],
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default nextConfig;
