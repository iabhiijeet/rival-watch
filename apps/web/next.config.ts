import './src/lib/env.ts';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@rivalwatch/shared'],
};

export default nextConfig;
