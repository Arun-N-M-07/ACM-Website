import type { Metadata } from 'next';
import { ArchiveDocument } from '@/components/archive/ArchiveDocument';
import { ArchiveLayerControls } from '@/components/archive/ArchiveLayerControls';
import { Experience } from '@/components/experience/Experience';
import { OwnsItsScroll } from '@/components/experience/OwnsItsScroll';
import { SHOW } from '@/components/mosaic/show';
import { SITE_DESCRIPTION } from '@/lib/seo';
import { COME_HOME } from '@/lib/visits';

export const metadata: Metadata = {
  title: 'The 3D journey',
  alternates: { canonical: '/journey' },
  // (A page's own openGraph replaces the layout's whole: the share card is named again.)
  openGraph: { title: 'The 3D journey · ACM-CEG', description: SITE_DESCRIPTION, url: '/journey', type: 'website', images: '/opengraph-image' },
};

/**
 * The immersive journey (the red pill, from the intro at /), plus the complete
 * chapter as server-rendered HTML in the #archive layer (the text version /
 * no-WebGL edition), so every fact on the page is crawlable and reachable
 * without the 3D.
 */
export default function JourneyPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: COME_HOME }} />
      <OwnsItsScroll />
      <a className="skip-link" href="#archive">
        Skip the 3D journey — read ACM-CEG as a page
      </a>
      <main id="journey">
        <Experience />
      </main>
      <script dangerouslySetInnerHTML={{ __html: SHOW }} />
      {/* (Nothing is shown before there is this much of it: opened at its end, the mosaic stands in its first picture.) */}
      <link rel="expect" href="#first-picture" blocking="render" />
      <i id="first-picture" hidden />
      {/* (data-unread: not laid out, nor its photographs asked for, until somebody opens it — journey.css.) */}
      <div id="archive" className="archive-layer" data-lenis-prevent data-unread inert>
        <ArchiveLayerControls />
        <ArchiveDocument headingLevel={2} />
      </div>
    </>
  );
}
