import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No dev-tools badge: in development it sat over the sound control on phones.
  devIndicators: false,
  // three / drei ship modern ESM; transpiling keeps older Safari builds happy.
  transpilePackages: ['three'],
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 90],
  },
  async headers() {
    return [
      {
        // The photographs as they are sent (scripts/photos.mjs): the name changes with the photograph, so a browser that
        // has one never needs to ask again.
        source: '/photos/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        // Large static media and (future) GLB models are content-addressed by name,
        // so let browsers cache them aggressively.
        source: '/:dir(models|media|brand|offer)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
    ];
  },
};

export default nextConfig;
