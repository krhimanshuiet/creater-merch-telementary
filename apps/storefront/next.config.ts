import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@merch/telemetry-sdk'],
};

export default nextConfig;
