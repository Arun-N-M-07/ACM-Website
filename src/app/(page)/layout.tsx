import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { SiteBar } from '@/components/page/SiteBar';
import { SiteFoot } from '@/components/page/SiteFoot';
import { TwoWays } from '@/components/page/TwoWays';
import { SHOW } from '@/components/mosaic/show';
import { COME_UP, MARK_RETURNING } from '@/lib/visits';
import '@/components/editorial/editorial.css';
import '@/components/page/page.css';

/** (Round the page, a browser that asks for a colour has the page's own.) */
export const viewport: Viewport = { themeColor: '#080808' };

/**
 * Read as Page: the chapter as a small website — a page for each part of it, under one bar. Nothing here loads any of the
 * 3D journey, or moves by itself. (But its home and the journey's end lie next to each other, and there is a way over: TwoWays.)
 */
export default function PageLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: MARK_RETURNING + COME_UP }} />
      {/* (First of all: what the journey leaves on the screen is there in the first picture of the page.) */}
      <TwoWays />
      <script dangerouslySetInnerHTML={{ __html: SHOW }} />
      {/*
        (What the journey left on the screen stays there until the page has got this far: else its first picture is now and then the dark alone. Never the
        first thing in here, nor in a page: it stands in the head, and Next scrolls to the first thing there is.)
      */}
      <link rel="expect" href="#first-picture" blocking="render" />
      <i id="first-picture" hidden />
      <div className="publication page chapter-edition">
        <a className="skip-link" href="#content">Skip to the content</a>
        <SiteBar />
        <main id="content" tabIndex={-1}>{children}</main>
        <SiteFoot />
      </div>
    </>
  );
}
