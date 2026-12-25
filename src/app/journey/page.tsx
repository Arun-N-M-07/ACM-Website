import type { Metadata } from 'next';
import { ArchiveDocument } from '@/components/archive/ArchiveDocument';
import { ArchiveLayerControls } from '@/components/archive/ArchiveLayerControls';
import { Experience } from '@/components/experience/Experience';
import { OwnsItsScroll } from '@/components/experience/OwnsItsScroll';
import { SITE_DESCRIPTION } from '@/lib/seo';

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
      <OwnsItsScroll />
      <a className="skip-link" href="#archive">
        Skip the 3D journey — read ACM-CEG as a page
      </a>
      <main id="journey">
        <Experience />
      </main>
      {/* (data-unread: not laid out, nor its photographs asked for, until somebody opens it — journey.css.) */}
      <div id="archive" className="archive-layer" data-lenis-prevent data-unread inert>
        <ArchiveLayerControls />
        <ArchiveDocument headingLevel={2} />
      </div>
    </>
  );
}
