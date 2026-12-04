import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: [
    'ais-dev-vaauznqqtkto3piaylwfni-44997727951.us-east1.run.app',
    'ais-pre-vaauznqqtkto3piaylwfni-44997727951.us-east1.run.app',
    '**.run.app',
    '**.google.com',
    '**.googleusercontent.com',
    '127.0.0.1',
    'localhost',
  ],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;
