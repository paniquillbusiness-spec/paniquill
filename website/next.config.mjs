import { R2_IMAGE_REWRITES } from './lib/r2Rewrites.mjs';

const RAW_API = process.env.API_URL || 'http://localhost:4000';
const API_URL = /^https?:\/\//.test(RAW_API) ? RAW_API : `https://${RAW_API}`;

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return {
      beforeFiles: R2_IMAGE_REWRITES,
      afterFiles: [
        { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
        { source: '/uploads/:path*', destination: `${API_URL}/uploads/:path*` },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
        ],
      },
      {
        source: '/session/:path*',
        headers: [
          { key: 'Permissions-Policy', value: 'camera=*, microphone=*, display-capture=*, fullscreen=*, geolocation=()' },
        ],
      },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'pub-fef4f1a5444d4222b1f5480f9dd0f105.r2.dev' },
      { protocol: 'https', hostname: '**.r2.dev' },
    ],
  },
  poweredByHeader: false,
};

export default nextConfig;
