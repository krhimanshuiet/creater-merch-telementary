import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@merch/telemetry-sdk'],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  outputFileTracingIncludes: {
    '/api/collect': ['../../gtm-templates/capi-dedup-tag.js'],
  },
};

export default nextConfig;
