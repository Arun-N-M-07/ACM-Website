import type { ReactNode } from 'react';
import { SiteBar } from '@/components/page/SiteBar';
import { SiteFoot } from '@/components/page/SiteFoot';
import { MARK_RETURNING } from '@/lib/visits';
import '@/components/editorial/editorial.css';
import '@/components/page/page.css';

/**
 * Read as Page: the chapter as a small website — a page for each part of it, under one bar. Nothing here loads any of the
 * 3D journey, or moves by itself.
 */
export default function PageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="publication page chapter-edition">
      <script dangerouslySetInnerHTML={{ __html: MARK_RETURNING }} />
      <a className="skip-link" href="#content">Skip to the content</a>
      <SiteBar />
      <main id="content" tabIndex={-1}>{children}</main>
      <SiteFoot />
    </div>
  );
}
