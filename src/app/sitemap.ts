import type { MetadataRoute } from 'next';
import { PAGES } from '@/components/page/pages';
import { EVENTS } from '@/content/events';
import { SITE_URL } from '@/lib/seo';

/** (Made with the site: also when it is built as plain files.) */
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE_URL}/journey`, lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    ...PAGES.map((p, i) => ({ url: `${SITE_URL}${p.href}`, lastModified: now, changeFrequency: 'monthly' as const, priority: i ? 0.8 : 0.9 })),
    ...EVENTS.map((e) => ({
      url: `${SITE_URL}/events/${e.slug}`,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: e.flagship ? 0.8 : 0.6,
    })),
  ];
}
