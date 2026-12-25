import { ContactDetails, Membership } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { CHAPTER } from '@/content/chapter';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/contact', 'Get in touch', `Write to, call or find the ACM-CEG Student Chapter: ${CHAPTER.contact.email}, ${CHAPTER.contact.address.join(', ')}.`);

export default function ContactPage() {
  return (
    <PageFrame at="/contact" label="Contact" title="Get in touch">
      <ContactDetails />
      <div className="chapter-reading page-gap">
        <h2 className="publication-label">Joining the chapter</h2>
        <Membership />
      </div>
    </PageFrame>
  );
}
