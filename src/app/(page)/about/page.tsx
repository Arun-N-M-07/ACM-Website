import { Legacy, Membership, Purpose } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { PageLink } from '@/components/page/PageLink';
import { CHAPTER } from '@/content/chapter';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/about', 'About the chapter', CHAPTER.whatIsAcm);

export default function AboutPage() {
  return (
    <PageFrame at="/about" label="Chapter" title="About the chapter">
      <div className="page-intro">
        <p className="page-say">{CHAPTER.whatIsAcm}</p>
        <div>
          <Membership />
          <p className="page-more"><PageLink href="/faq">Frequently asked →</PageLink></p>
        </div>
      </div>
      <Purpose />
      <Legacy />
    </PageFrame>
  );
}
