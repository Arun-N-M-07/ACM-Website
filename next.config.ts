import type { NextConfig } from 'next';

/** `npm run build:files`: the whole site as plain files (out/), for a web host that only serves files. docs/HOSTING.md. */
const AS_FILES = process.env.BUILD_AS_FILES === '1';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // (A folder and an index.html for every page: its address opens on any host, with no rules to set up.)
  ...(AS_FILES ? { output: 'export' as const, trailingSlash: true } : {}),
  // No dev-tools badge: in development it sat over the sound control on phones.
  devIndicators: false,
  // three / drei ship modern ESM; transpiling keeps older Safari builds happy.
  transpilePackages: ['three'],
  images: {
    unoptimized: AS_FILES,
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 90],
  },
  // (As plain files, these are the web host's to send: scripts/htaccess.)
  headers: AS_FILES ? undefined : async () => [
    {
      // The photographs as they are sent (scripts/photos.mjs): the name changes with the photograph, so a browser that
      // has one never needs to ask again.
      source: '/photos/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
    {
      // Large static media, the campus's map, the soundtrack, Explore's pictures and (future) GLB models:
      // kept for a week, and looked up again behind the visitor's back after that.
      source: '/:dir(models|media|brand|offer|data|audio|chapters)/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
    },
  ],
};

export default nextConfig;
