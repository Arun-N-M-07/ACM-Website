import { GalleryPhotographs } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { GALLERY } from '@/content/gallery';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/gallery', 'Gallery', 'The ACM-CEG Student Chapter in photographs: events, workshops, competitions and the people at them.');

const KINDS = [...new Set(GALLERY.map((item) => item.category))].map((kind) => [kind, GALLERY.filter((item) => item.category === kind).length] as const);

/** The photographs; and, without any script, one kind of them at a time (page.css: each choice shows its own). */
export default function GalleryPage() {
  return (
    <PageFrame at="/gallery" label="In photographs" title="Gallery">
      <fieldset className="page-kinds">
        <legend className="sr-only">Which photographs</legend>
        {[['all', GALLERY.length] as const, ...KINDS].map(([kind, n]) => (
          <label key={kind}>
            <input type="radio" name="photographs" value={kind} defaultChecked={kind === 'all'} />
            <span>{kind} <small>{n}</small></span>
          </label>
        ))}
      </fieldset>
      <GalleryPhotographs first />
    </PageFrame>
  );
}
