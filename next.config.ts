import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Dev-only: lets the dev server hydrate when opened on 127.0.0.1 as well as localhost.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
};

export default nextConfig;
