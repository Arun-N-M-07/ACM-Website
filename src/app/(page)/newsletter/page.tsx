import { NewsletterIssues } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { NEWSLETTER } from '@/content/newsletter';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/newsletter', `${NEWSLETTER.title}, the newsletter`, `${NEWSLETTER.title}, the ACM-CEG Student Chapter’s newsletter (formerly ${NEWSLETTER.formerly}): every issue.`);

export default function NewsletterPage() {
  return (
    <PageFrame at="/newsletter" label="The newsletter" title={NEWSLETTER.title}>
      <NewsletterIssues />
    </PageFrame>
  );
}
