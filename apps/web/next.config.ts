import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@fitnstyle/core'],
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default nextConfig;
