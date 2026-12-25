import { Questions } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { FAQ } from '@/content/faq';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/faq', 'Frequently asked', `What ACM-CEG is, who can join, what it costs and what it runs: ${FAQ.length} questions, answered.`);

const jsonLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };

export default function FaqPage() {
  return (
    <PageFrame at="/faq" label="Questions" title="Frequently asked">
      <Questions />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </PageFrame>
  );
}
