/**
 * A photograph of the chapter's, sent at the size it is shown: files cut beforehand by scripts/photos.mjs (AVIF, or WebP
 * where that is not known), never the original, and nothing encoded while a visitor waits.
 *
 * Its place is held at its own proportions until it comes, and it is asked for only as it nears the screen — unless it is
 * `first`: what the page opens on. (The page's own, PagePhoto, stands there in sixteen pixels meanwhile.)
 */
import table from '@/content/generated/photos.json';

interface Cut {
  id: string;
  w: number;
  h: number;
  widths: number[];
}
const CUTS = table as Record<string, Cut>;
/** A photograph's path under /public, however it is written in a link: what it is known by. */
export const photoKey = (src: string) => decodeURI(src.split('?')[0]);

/** One file of a photograph's, at least so wide (or as wide as there is): for a share card and the like. */
export const photoFile = (src: string, width: number) => {
  const cut = CUTS[photoKey(src)];
  return cut && { url: `/photos/${cut.id}-${cut.widths.find((w) => w >= width) ?? cut.widths[cut.widths.length - 1]}.webp`, cut };
};

/** How wide it is shown, on screens up to so many pixels wide (0: any wider): in vw, or in pixels where the page has stopped growing with the screen. */
export type Shown = readonly (readonly [upTo: number, wide: number | `${number}px`])[];
const sizes = (shown: Shown, of = 1) => shown.map(([upTo, wide]) => `${upTo ? `(max-width: ${upTo}px) ` : ''}${typeof wide === 'number' ? `${+(wide * of).toFixed(1)}vw` : `${Math.round(parseInt(wide) * of)}px`}`).join(', ');
const files = (cut: Cut, type: 'avif' | 'webp') => cut.widths.map((w) => `/photos/${cut.id}-${w}.${type} ${w}w`).join(', ');
/** A phone's three pixels to one are finer than the eye asks of a photograph: two to one is sent. */
const DENSE = '(min-resolution: 2.5dppx), (-webkit-min-device-pixel-ratio: 2.5)';

export interface PhotoProps {
  src: string;
  alt: string;
  shown: Shown;
  first?: boolean;
  tiny?: string;
}

export function Photo({ src, alt, shown, first = false, tiny }: PhotoProps) {
  const file = photoFile(src, 800);
  // (Supplied, but not cut yet: `npm run photos` was not run.)
  // eslint-disable-next-line @next/next/no-img-element
  if (!file) return <img className="photo" src={src} alt={alt} loading="lazy" decoding="async" />;
  const { url, cut } = file;
  return (
    <picture>
      {(['avif', 'webp'] as const).flatMap((type) => [
        <source key={`${type}-dense`} type={`image/${type}`} media={DENSE} srcSet={files(cut, type)} sizes={sizes(shown, 2 / 3)} />,
        <source key={type} type={`image/${type}`} srcSet={files(cut, type)} sizes={sizes(shown)} />,
      ])}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="photo" src={url} alt={alt} width={cut.w} height={cut.h} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined}
        decoding="async" data-photo={photoKey(src)} style={tiny ? { backgroundImage: `url(${tiny})` } : undefined} />
    </picture>
  );
}
