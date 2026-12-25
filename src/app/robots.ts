import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/** (Made with the site: also when it is built as plain files.) */
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
